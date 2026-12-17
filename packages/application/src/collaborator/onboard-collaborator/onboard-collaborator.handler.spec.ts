import {
  AdministrativeRoles,
  CollaboratorStatuses,
  ConflictError,
  DomainValidationError,
  type AdministrativeRole,
} from '@core/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AdministrativeActor } from '../../authorization/administrative-actor.js';
import { ForbiddenError } from '../../sdk/errors/application-errors.js';
import {
  FakeInitialAccessProvisioner,
  FixedClock,
  InMemoryCollaboratorRepository,
  RecordingAuditPublisher,
  RecordingUnitOfWork,
  SequentialIdGenerator,
} from '../../testing/fakes.js';
import {
  OnboardCollaboratorCommand,
  type OnboardCollaboratorInput,
} from './onboard-collaborator.command.js';
import { OnboardCollaboratorHandler } from './onboard-collaborator.handler.js';

const COLLABORATOR_ID = '019aed2c-6c00-7000-8000-000000000001';
const EVENT_ID = '019aed2c-6c00-7000-8000-000000000002';
const TEMPORARY_PASSWORD = 'k7qm2wx9rt4hb8nz';

const manager: AdministrativeActor = {
  userId: 'hr-manager-1',
  role: AdministrativeRoles.HR_MANAGER,
};

const input: OnboardCollaboratorInput = {
  username: 'Ana.Perez',
  givenNames: 'Ana María',
  familyNames: 'Pérez Gómez',
  corporateEmail: 'ana.perez@example.com',
  employeeNumber: 'emp-0042',
  jobTitle: 'Analista de nómina',
};

describe('OnboardCollaboratorHandler', () => {
  let unitOfWork: RecordingUnitOfWork;
  let collaborators: InMemoryCollaboratorRepository;
  let provisioner: FakeInitialAccessProvisioner;
  let auditPublisher: RecordingAuditPublisher;
  let handler: OnboardCollaboratorHandler;

  beforeEach(() => {
    unitOfWork = new RecordingUnitOfWork();
    collaborators = new InMemoryCollaboratorRepository(unitOfWork);
    provisioner = new FakeInitialAccessProvisioner([TEMPORARY_PASSWORD, 'second-password']);
    auditPublisher = new RecordingAuditPublisher(unitOfWork);
    handler = new OnboardCollaboratorHandler(
      collaborators,
      provisioner,
      unitOfWork,
      new SequentialIdGenerator([COLLABORATOR_ID, EVENT_ID, 'id-3', 'id-4']),
      auditPublisher,
      // 2026-12-06 21:00 in Bogota: the generated password expires at midnight local time.
      new FixedClock(new Date('2026-12-07T02:00:00Z'), 'America/Bogota'),
    );
  });

  it('registers an active collaborator and returns the temporary password once (CA-19)', async () => {
    const result = await handler.execute(new OnboardCollaboratorCommand(manager, input));

    expect(result).toEqual({
      collaboratorId: COLLABORATOR_ID,
      username: 'ana.perez',
      initialAccess: { kind: 'TEMPORARY_PASSWORD', temporaryPassword: TEMPORARY_PASSWORD },
    });
    const stored = collaborators.stored.get(COLLABORATOR_ID);
    expect(stored?.status).toBe(CollaboratorStatuses.ACTIVE);
    expect(stored?.employeeNumber).toBe('EMP-0042');
    expect(unitOfWork.outcomes).toEqual(['committed']);
  });

  it('stores only the hash, to be changed on first sign-in, expiring at the end of the day (CA-22, CA-31)', async () => {
    await handler.execute(new OnboardCollaboratorCommand(manager, input));

    const credential = collaborators.stored.get(COLLABORATOR_ID)?.credential;
    expect(credential?.passwordHash).toBe(`hashed:${TEMPORARY_PASSWORD}`);
    expect(credential?.mustChangePassword).toBe(true);
    expect(credential?.expiresAt?.toISOString()).toBe('2026-12-07T05:00:00.000Z');
  });

  it('publishes the onboarding after commit, without the password (CA-17, CA-19)', async () => {
    await handler.execute(new OnboardCollaboratorCommand(manager, input));

    expect(auditPublisher.published).toEqual([
      {
        eventId: EVENT_ID,
        type: 'COLLABORATOR_ONBOARDED',
        occurredAt: new Date('2026-12-07T02:00:00Z'),
        origin: 'server',
        details: { collaboratorId: COLLABORATOR_ID, actorUserId: 'hr-manager-1' },
      },
    ]);
    expect(JSON.stringify(auditPublisher.published)).not.toContain(TEMPORARY_PASSWORD);
  });

  it('lets an Administrator onboard too', async () => {
    const administrator = { userId: 'admin-1', role: AdministrativeRoles.ADMINISTRATOR };

    await expect(
      handler.execute(new OnboardCollaboratorCommand(administrator, input)),
    ).resolves.toMatchObject({ collaboratorId: COLLABORATOR_ID });
  });

  it.each<AdministrativeRole>([
    AdministrativeRoles.HR_VIEWER,
    'COLLABORATOR' as AdministrativeRole,
  ])('forbids the role %s and changes nothing (CA-20, CA-41)', async (role) => {
    const command = new OnboardCollaboratorCommand({ userId: 'someone', role }, input);

    await expect(handler.execute(command)).rejects.toBeInstanceOf(ForbiddenError);
    expect(provisioner.issuedCount).toBe(0);
    expect(collaborators.stored.size).toBe(0);
    expect(auditPublisher.published).toEqual([]);
  });

  it('rejects invalid data with every issue and stores nothing (CA-21)', async () => {
    const command = new OnboardCollaboratorCommand(manager, {
      ...input,
      corporateEmail: 'not-an-email',
      jobTitle: ' ',
    });

    const error: unknown = await handler.execute(command).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(DomainValidationError);
    expect((error as DomainValidationError).issues.map((issue) => issue.field)).toEqual([
      'corporateEmail',
      'jobTitle',
    ]);
    expect(collaborators.stored.size).toBe(0);
    expect(auditPublisher.published).toEqual([]);
  });

  it('rejects a username that differs only in case from an existing one (CA-63)', async () => {
    await handler.execute(new OnboardCollaboratorCommand(manager, input));
    const duplicate = new OnboardCollaboratorCommand(manager, {
      ...input,
      username: 'ANA.PEREZ',
      corporateEmail: 'other@example.com',
      employeeNumber: 'EMP-0043',
    });

    await expect(handler.execute(duplicate)).rejects.toMatchObject({
      constructor: ConflictError,
      code: 'COLLABORATOR_USERNAME_TAKEN',
    });
    expect(unitOfWork.outcomes).toEqual(['committed', 'rolled back']);
    expect(collaborators.stored.size).toBe(1);
    expect(auditPublisher.published).toHaveLength(1);
  });
});
