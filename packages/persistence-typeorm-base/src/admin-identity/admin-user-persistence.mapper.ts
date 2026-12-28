import type { PersistenceMapper } from '@adapters/persistence-common';
import { AdminUser, PasswordCredential, type Passkey } from '@core/domain';
import { AdminPasskeyEntity } from './admin-passkey.entity.js';
import { AdminUserEntity } from './admin-user.entity.js';

/** The rows of one account: its own and one per passkey. */
export interface AdminUserRecord {
  readonly adminUser: AdminUserEntity;
  readonly passkeys: readonly AdminPasskeyEntity[];
}

/** Converts an administrative account and its passkeys to and from their rows (ADR-007 §2). */
export class AdminUserPersistenceMapper implements PersistenceMapper<AdminUser, AdminUserRecord> {
  toDomain({ adminUser: record, passkeys }: AdminUserRecord): AdminUser {
    return AdminUser.reconstitute({
      id: record.id,
      username: record.username,
      email: record.email,
      role: record.role,
      status: record.status,
      credential: PasswordCredential.reconstitute(
        record.passwordHash,
        record.mustChangePassword,
        record.passwordExpiresAt,
      ),
      passkeys: passkeys.map((passkey) => ({
        credentialId: passkey.credentialId,
        publicKey: passkey.publicKey,
        signatureCounter: passkey.signatureCounter,
        transports: passkey.transports,
        registeredAt: passkey.registeredAt,
      })),
      createdAt: record.createdAt,
    });
  }

  toPersistence(domain: AdminUser): AdminUserRecord {
    const record = new AdminUserEntity();
    record.id = domain.id;
    record.username = domain.username;
    record.email = domain.email;
    record.role = domain.role;
    record.status = domain.status;
    record.passwordHash = domain.credential.passwordHash;
    record.mustChangePassword = domain.credential.mustChangePassword;
    record.passwordExpiresAt = domain.credential.expiresAt;
    record.createdAt = domain.createdAt;
    return {
      adminUser: record,
      passkeys: domain.passkeys.map((passkey) => toPasskeyRecord(domain.id, passkey)),
    };
  }
}

function toPasskeyRecord(adminUserId: string, passkey: Passkey): AdminPasskeyEntity {
  const record = new AdminPasskeyEntity();
  record.credentialId = passkey.credentialId;
  record.adminUserId = adminUserId;
  record.publicKey = passkey.publicKey;
  record.signatureCounter = passkey.signatureCounter;
  record.transports = [...passkey.transports];
  record.registeredAt = passkey.registeredAt;
  return record;
}
