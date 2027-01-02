// Fakes of the ports for handler tests (ADR-017). Excluded from the build.
import {
  CollaboratorErrorCodes,
  ConflictError,
  type Clock,
  type Collaborator,
  type CollaboratorRepository,
} from '@core/domain';
import type {
  InitialAccessProvisioner,
  IssuedInitialAccess,
} from '../initial-access/initial-access-provisioner.js';
import type { AuditEvent, AuditPublisher } from '../sdk/ports/audit-publisher.js';
import type { IdGenerator } from '../sdk/ports/id-generator.js';
import type { UnitOfWork } from '../sdk/ports/unit-of-work.js';

export class FixedClock implements Clock {
  constructor(
    private instant: Date,
    readonly timeZone = 'America/Bogota',
  ) {}

  advance(elapsedMs: number): void {
    this.instant = new Date(this.instant.getTime() + elapsedMs);
  }

  now(): Date {
    return new Date(this.instant);
  }
}

/** Hands out the given identifiers in order. */
export class SequentialIdGenerator implements IdGenerator {
  #next = 0;

  constructor(private readonly ids: readonly string[]) {}

  newId(): string {
    const id = this.ids[this.#next];
    if (id === undefined) throw new Error('SequentialIdGenerator ran out of identifiers.');
    this.#next += 1;
    return id;
  }
}

/** Runs the work in place and remembers whether a transaction is open and how it ended. */
export class RecordingUnitOfWork implements UnitOfWork {
  isOpen = false;
  readonly outcomes: ('committed' | 'rolled back')[] = [];

  async run<TResult>(work: () => Promise<TResult>): Promise<TResult> {
    this.isOpen = true;
    try {
      const result = await work();
      this.outcomes.push('committed');
      return result;
    } catch (error) {
      this.outcomes.push('rolled back');
      throw error;
    } finally {
      this.isOpen = false;
    }
  }
}

/** Keeps collaborators in memory with the uniqueness rules of the real repository. */
export class InMemoryCollaboratorRepository implements CollaboratorRepository {
  readonly stored = new Map<string, Collaborator>();

  constructor(private readonly unitOfWork: RecordingUnitOfWork) {}

  add(collaborator: Collaborator): Promise<void> {
    if (!this.unitOfWork.isOpen) {
      return Promise.reject(new Error('Writes must run inside a unit of work.'));
    }
    const existing = [...this.stored.values()];
    if (existing.some((other) => other.username === collaborator.username)) {
      return Promise.reject(new ConflictError(CollaboratorErrorCodes.USERNAME_TAKEN));
    }
    if (existing.some((other) => other.corporateEmail === collaborator.corporateEmail)) {
      return Promise.reject(new ConflictError(CollaboratorErrorCodes.CORPORATE_EMAIL_TAKEN));
    }
    if (existing.some((other) => other.employeeNumber === collaborator.employeeNumber)) {
      return Promise.reject(new ConflictError(CollaboratorErrorCodes.EMPLOYEE_NUMBER_TAKEN));
    }
    this.stored.set(collaborator.id, collaborator);
    return Promise.resolve();
  }

  findById(id: string): Promise<Collaborator | null> {
    return Promise.resolve(this.stored.get(id) ?? null);
  }
}

export class RecordingAuditPublisher implements AuditPublisher {
  readonly published: AuditEvent[] = [];

  constructor(private readonly unitOfWork?: RecordingUnitOfWork) {}

  publish(event: AuditEvent): void {
    if (this.unitOfWork?.isOpen) throw new Error('Audit events are published after commit.');
    this.published.push(event);
  }

  publishConfirmed(events: readonly AuditEvent[]): Promise<void> {
    this.published.push(...events);
    return Promise.resolve();
  }
}

/** Issues the given temporary passwords with a recognizable fake hash. */
export class FakeInitialAccessProvisioner implements InitialAccessProvisioner {
  issuedCount = 0;

  constructor(private readonly temporaryPasswords: readonly string[]) {}

  issue(): Promise<IssuedInitialAccess> {
    const temporaryPassword = this.temporaryPasswords[this.issuedCount];
    if (temporaryPassword === undefined) {
      return Promise.reject(new Error('FakeInitialAccessProvisioner ran out of passwords.'));
    }
    this.issuedCount += 1;
    return Promise.resolve({
      passwordHash: `hashed:${temporaryPassword}`,
      result: { kind: 'TEMPORARY_PASSWORD', temporaryPassword },
    });
  }
}
