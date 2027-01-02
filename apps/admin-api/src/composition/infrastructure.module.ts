import {
  TypeOrmAdminSessionRepository,
  TypeOrmAdminUserRepository,
  TypeOrmInstallationRepository,
  TypeOrmUnitOfWork,
} from '@adapters/persistence-typeorm-base';
import {
  createPostgresDataSource,
  PostgresConfig,
  readPostgresUniqueViolation,
} from '@adapters/persistence-typeorm-postgres';
import { SystemClock } from '@adapters/runtime-common';
import {
  Argon2idPasswordHasher,
  ConfiguredServerCodeVerifier,
  EmbeddedCommonPasswordChecker,
  RandomSecretTokens,
  SimpleWebAuthnPasskeyVerifier,
  UuidV7IdGenerator,
} from '@adapters/security';
import {
  createValkeyClient,
  RedisPasskeyCeremonyStore,
  RedisSignInAttemptLimiter,
  SignInLimitConfig,
  ValkeyConfig,
} from '@adapters/token-store-redis';
import {
  AUDIT_PUBLISHER,
  COMMON_PASSWORD_CHECKER,
  ID_GENERATOR,
  PASSKEY_CEREMONY_STORE,
  PASSKEY_VERIFIER,
  PASSWORD_HASHER,
  SECRET_TOKENS,
  SERVER_CODE_VERIFIER,
  SIGN_IN_ATTEMPT_LIMITER,
  UNIT_OF_WORK,
} from '@core/application';
import {
  ADMIN_SESSION_POLICY,
  ADMIN_SESSION_REPOSITORY,
  ADMIN_USER_REPOSITORY,
  CLOCK,
  INSTALLATION_REPOSITORY,
  type AdminSessionPolicy,
} from '@core/domain';
import {
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
  type OnModuleInit,
  type Provider,
} from '@nestjs/common';
import { AdminApiConfig } from './admin-api.config.js';
import { UnconnectedAuditPublisher } from './unconnected-audit-publisher.js';

export const POSTGRES_DATA_SOURCE = Symbol('PostgresDataSource');
export const VALKEY_CLIENT = Symbol('ValkeyClient');

type PostgresDataSource = ReturnType<typeof createPostgresDataSource>;
type ValkeyClient = ReturnType<typeof createValkeyClient>;

const PROCESS_NAME = 'gafete-admin-api';
const RELYING_PARTY_NAME = 'Gafete';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

const PORT_BINDINGS: Provider[] = [
  {
    provide: CLOCK,
    inject: [AdminApiConfig],
    useFactory: (config: AdminApiConfig) => new SystemClock(config.TIME_ZONE),
  },
  { provide: ID_GENERATOR, useClass: UuidV7IdGenerator },
  { provide: PASSWORD_HASHER, useFactory: () => new Argon2idPasswordHasher() },
  { provide: SECRET_TOKENS, useClass: RandomSecretTokens },
  {
    provide: ADMIN_SESSION_POLICY,
    inject: [AdminApiConfig],
    useFactory: (config: AdminApiConfig): AdminSessionPolicy => ({
      idleTimeoutMs: config.SESSION_IDLE_MINUTES * MINUTE_MS,
      absoluteLifetimeMs: config.SESSION_MAX_DAYS * DAY_MS,
      reauthenticationWindowMs: config.REAUTHENTICATION_MINUTES * MINUTE_MS,
    }),
  },
  { provide: COMMON_PASSWORD_CHECKER, useClass: EmbeddedCommonPasswordChecker },
  { provide: AUDIT_PUBLISHER, useClass: UnconnectedAuditPublisher },
  {
    provide: SERVER_CODE_VERIFIER,
    inject: [AdminApiConfig],
    useFactory: (config: AdminApiConfig) => new ConfiguredServerCodeVerifier(config.SERVER_CODE),
  },
  {
    provide: PASSKEY_VERIFIER,
    inject: [AdminApiConfig],
    useFactory: ({ ADMIN_WEB_ORIGIN: origin }: AdminApiConfig) =>
      new SimpleWebAuthnPasskeyVerifier({
        name: RELYING_PARTY_NAME,
        id: new URL(origin).hostname,
        origin,
      }),
  },
  {
    provide: PASSKEY_CEREMONY_STORE,
    inject: [VALKEY_CLIENT],
    useFactory: (client: ValkeyClient) => new RedisPasskeyCeremonyStore(client),
  },
  {
    provide: SIGN_IN_ATTEMPT_LIMITER,
    inject: [VALKEY_CLIENT, SignInLimitConfig],
    useFactory: (client: ValkeyClient, config: SignInLimitConfig) =>
      new RedisSignInAttemptLimiter(client, config),
  },
  {
    provide: UNIT_OF_WORK,
    inject: [POSTGRES_DATA_SOURCE],
    useFactory: (dataSource: PostgresDataSource) => new TypeOrmUnitOfWork(dataSource),
  },
  {
    provide: ADMIN_USER_REPOSITORY,
    inject: [UNIT_OF_WORK],
    useFactory: (unitOfWork: TypeOrmUnitOfWork) =>
      new TypeOrmAdminUserRepository(unitOfWork, readPostgresUniqueViolation),
  },
  {
    provide: ADMIN_SESSION_REPOSITORY,
    inject: [UNIT_OF_WORK],
    useFactory: (unitOfWork: TypeOrmUnitOfWork) => new TypeOrmAdminSessionRepository(unitOfWork),
  },
  {
    provide: INSTALLATION_REPOSITORY,
    inject: [UNIT_OF_WORK],
    useFactory: (unitOfWork: TypeOrmUnitOfWork) =>
      new TypeOrmInstallationRepository(unitOfWork, readPostgresUniqueViolation),
  },
];

/**
 * Binds the ports to their adapters and owns the connections: it opens them before the API
 * listens, so the process fails at startup when a store is unreachable, and closes them last.
 */
@Module({
  providers: [
    {
      provide: POSTGRES_DATA_SOURCE,
      inject: [PostgresConfig],
      useFactory: (config: PostgresConfig) => createPostgresDataSource(config, PROCESS_NAME),
    },
    {
      provide: VALKEY_CLIENT,
      inject: [ValkeyConfig],
      useFactory: (config: ValkeyConfig) => createValkeyClient(config, PROCESS_NAME),
    },
    ...PORT_BINDINGS,
  ],
  exports: PORT_BINDINGS,
})
export class InfrastructureModule implements OnModuleInit, OnApplicationShutdown {
  readonly #logger = new Logger(InfrastructureModule.name);

  constructor(
    @Inject(POSTGRES_DATA_SOURCE) private readonly dataSource: PostgresDataSource,
    @Inject(VALKEY_CLIENT) private readonly valkey: ValkeyClient,
  ) {}

  async onModuleInit(): Promise<void> {
    // Without a listener, ioredis prints connection errors outside the structured log.
    this.valkey.on('error', (error: Error) => {
      this.#logger.error(`Valkey connection error: ${error.message}`);
    });
    await Promise.all([this.dataSource.initialize(), this.valkey.connect()]);
  }

  async onApplicationShutdown(): Promise<void> {
    this.valkey.disconnect();
    if (this.dataSource.isInitialized) await this.dataSource.destroy();
  }
}
