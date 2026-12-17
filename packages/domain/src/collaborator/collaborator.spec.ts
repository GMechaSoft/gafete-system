import { describe, expect, it } from 'vitest';
import { PasswordCredential } from '../sdk/credentials/password-credential.js';
import type { Clock } from '../sdk/time/clock.js';
import { DomainValidationError } from '../sdk/validation/domain-validation-error.js';
import { ValidationCodes, type ValidationIssue } from '../sdk/validation/validation-issue.js';
import { CollaboratorLimits, CollaboratorStatuses } from './collaborator-rules.js';
import { Collaborator, type CollaboratorProfile } from './collaborator.js';

const COLLABORATOR_ID = '019aed2c-6c00-7000-8000-000000000001';
const clock: Clock = { now: () => new Date('2026-12-06T15:00:00Z'), timeZone: 'America/Bogota' };
const credential = PasswordCredential.generated('$argon2id$hash', clock);

const validProfile: CollaboratorProfile = {
  username: 'ana.perez',
  givenNames: 'Ana María',
  familyNames: 'Pérez Gómez',
  corporateEmail: 'ana.perez@example.com',
  employeeNumber: 'EMP-0042',
  jobTitle: 'Analista de nómina',
};

function issuesOf(
  profile: Partial<CollaboratorProfile>,
  id = COLLABORATOR_ID,
): readonly ValidationIssue[] {
  try {
    Collaborator.create(id, { ...validProfile, ...profile }, credential, clock);
  } catch (error) {
    if (error instanceof DomainValidationError) return error.issues;
    throw error;
  }
  return [];
}

describe('Collaborator.create', () => {
  it('onboards an active collaborator with the generated credential', () => {
    const collaborator = Collaborator.create(COLLABORATOR_ID, validProfile, credential, clock);

    expect(collaborator.id).toBe(COLLABORATOR_ID);
    expect(collaborator.status).toBe(CollaboratorStatuses.ACTIVE);
    expect(collaborator.credential).toBe(credential);
    expect(collaborator.onboardedAt).toEqual(new Date('2026-12-06T15:00:00Z'));
    expect(collaborator.givenNames).toBe('Ana María');
    expect(collaborator.jobTitle).toBe('Analista de nómina');
  });

  it('stores identifiers in one case and free text trimmed with single spaces', () => {
    const collaborator = Collaborator.create(
      COLLABORATOR_ID,
      {
        username: '  Ana.Perez ',
        givenNames: ' Ana \t María ',
        familyNames: 'Pérez   Gómez',
        corporateEmail: ' Ana.Perez@Example.COM ',
        employeeNumber: ' emp-0042 ',
        jobTitle: 'Analista  de nómina ',
      },
      credential,
      clock,
    );

    expect(collaborator.username).toBe('ana.perez');
    expect(collaborator.givenNames).toBe('Ana María');
    expect(collaborator.familyNames).toBe('Pérez Gómez');
    expect(collaborator.corporateEmail).toBe('ana.perez@example.com');
    expect(collaborator.employeeNumber).toBe('EMP-0042');
    expect(collaborator.jobTitle).toBe('Analista de nómina');
  });

  it('composes text to NFC, so the same name typed two ways is stored once', () => {
    const decomposed = 'Pérez';
    const collaborator = Collaborator.create(
      COLLABORATOR_ID,
      { ...validProfile, familyNames: decomposed },
      credential,
      clock,
    );

    expect(collaborator.familyNames).toBe('Pérez');
  });

  it('reports every blank field once, with the operation code (CA-21)', () => {
    let thrown: unknown;
    try {
      Collaborator.create(
        ' ',
        {
          username: '',
          givenNames: '  ',
          familyNames: '',
          corporateEmail: ' ',
          employeeNumber: '',
          jobTitle: '\t',
        },
        credential,
        clock,
      );
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(DomainValidationError);
    const validationError = thrown as DomainValidationError;
    expect(validationError.code).toBe('COLLABORATOR_INVALID_FOR_CREATE');
    expect(validationError.issues).toEqual(
      [
        'id',
        'username',
        'givenNames',
        'familyNames',
        'corporateEmail',
        'employeeNumber',
        'jobTitle',
      ].map((field) => ({ field, code: ValidationCodes.NOT_BLANK, params: {} })),
    );
  });

  it.each([
    ['username', 'ab'],
    ['username', 'a'.repeat(CollaboratorLimits.USERNAME_MAX_LENGTH + 1)],
    ['givenNames', 'n'.repeat(CollaboratorLimits.NAMES_MAX_LENGTH + 1)],
    ['familyNames', 'n'.repeat(CollaboratorLimits.NAMES_MAX_LENGTH + 1)],
    ['employeeNumber', '9'.repeat(CollaboratorLimits.EMPLOYEE_NUMBER_MAX_LENGTH + 1)],
    ['jobTitle', 't'.repeat(CollaboratorLimits.JOB_TITLE_MAX_LENGTH + 1)],
  ] as const)('rejects a %s outside its length limits', (field, value) => {
    expect(issuesOf({ [field]: value })).toEqual([
      expect.objectContaining({ field, code: ValidationCodes.LENGTH_BETWEEN }),
    ]);
  });

  it('accepts values at the length limits', () => {
    expect(
      issuesOf({
        username: 'abc',
        givenNames: 'n'.repeat(CollaboratorLimits.NAMES_MAX_LENGTH),
        corporateEmail: `${'a'.repeat(242)}@example.com`,
        employeeNumber: '9'.repeat(CollaboratorLimits.EMPLOYEE_NUMBER_MAX_LENGTH),
      }),
    ).toEqual([]);
  });

  it.each([
    ['username', 'ana perez', 'USERNAME'],
    ['username', 'ana..perez', 'USERNAME'],
    ['username', '.ana', 'USERNAME'],
    ['username', 'añá', 'USERNAME'],
    ['corporateEmail', 'ana.perez', 'EMAIL'],
    ['corporateEmail', 'ana@example', 'EMAIL'],
    ['corporateEmail', 'ana@@example.com', 'EMAIL'],
    ['corporateEmail', 'ana perez@example.com', 'EMAIL'],
    ['employeeNumber', 'EMP_0042', 'EMPLOYEE_NUMBER'],
    ['employeeNumber', 'EMP--0042', 'EMPLOYEE_NUMBER'],
  ] as const)('rejects the %s %j as not matching %s', (field, value, pattern) => {
    expect(issuesOf({ [field]: value })).toEqual([
      { field, code: ValidationCodes.MATCHES, params: { pattern } },
    ]);
  });

  it.each(['ana', 'ana.perez', 'ana-perez_2', 'a1b2c3'])('accepts the username %j', (username) => {
    expect(issuesOf({ username })).toEqual([]);
  });
});

describe('Collaborator.reconstitute', () => {
  it('keeps stored values as they are, without validating them', () => {
    const collaborator = Collaborator.reconstitute({
      id: COLLABORATOR_ID,
      ...validProfile,
      username: 'Legacy User',
      status: CollaboratorStatuses.RETIRED,
      credential: PasswordCredential.reconstitute('$argon2id$hash', false, null),
      onboardedAt: new Date('2020-01-01T00:00:00Z'),
    });

    expect(collaborator.username).toBe('Legacy User');
    expect(collaborator.status).toBe(CollaboratorStatuses.RETIRED);
    expect(collaborator.credential.mustChangePassword).toBe(false);
  });
});
