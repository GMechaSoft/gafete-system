import { CollaboratorLimits, CollaboratorStatuses, type CollaboratorStatus } from '@core/domain';
import { Check, Column, Entity, PrimaryColumn, Unique } from 'typeorm';

/** Constraint names, shared by the entity and the repository's error translation. */
export const CollaboratorConstraints = {
  PRIMARY_KEY: 'pk_collaborators',
  USERNAME_UNIQUE: 'uq_collaborators_username',
  CORPORATE_EMAIL_UNIQUE: 'uq_collaborators_corporate_email',
  EMPLOYEE_NUMBER_UNIQUE: 'uq_collaborators_employee_number',
  STATUS_CHECK: 'ck_collaborators_status',
} as const;

const STATUS_VALUES = Object.values(CollaboratorStatuses)
  .map((status) => `'${status}'`)
  .join(', ');

/**
 * Row of a collaborator (ADR-007, ADR-021). Identifiers are stored normalized (lower-case
 * username and e-mail, upper-case employee number), so plain unique constraints compare them
 * case-insensitively on any engine.
 */
@Entity({ name: 'collaborators' })
@Unique(CollaboratorConstraints.USERNAME_UNIQUE, ['username'])
@Unique(CollaboratorConstraints.CORPORATE_EMAIL_UNIQUE, ['corporateEmail'])
@Unique(CollaboratorConstraints.EMPLOYEE_NUMBER_UNIQUE, ['employeeNumber'])
@Check(CollaboratorConstraints.STATUS_CHECK, `"status" IN (${STATUS_VALUES})`)
export class CollaboratorEntity {
  @PrimaryColumn({ type: 'uuid', primaryKeyConstraintName: CollaboratorConstraints.PRIMARY_KEY })
  id!: string;

  @Column({ type: 'varchar', length: CollaboratorLimits.USERNAME_MAX_LENGTH })
  username!: string;

  @Column({ name: 'given_names', type: 'varchar', length: CollaboratorLimits.NAMES_MAX_LENGTH })
  givenNames!: string;

  @Column({ name: 'family_names', type: 'varchar', length: CollaboratorLimits.NAMES_MAX_LENGTH })
  familyNames!: string;

  @Column({
    name: 'corporate_email',
    type: 'varchar',
    length: CollaboratorLimits.CORPORATE_EMAIL_MAX_LENGTH,
  })
  corporateEmail!: string;

  @Column({
    name: 'employee_number',
    type: 'varchar',
    length: CollaboratorLimits.EMPLOYEE_NUMBER_MAX_LENGTH,
  })
  employeeNumber!: string;

  @Column({ name: 'job_title', type: 'varchar', length: CollaboratorLimits.JOB_TITLE_MAX_LENGTH })
  jobTitle!: string;

  @Column({ type: 'varchar', length: 16 })
  status!: CollaboratorStatus;

  /** Argon2id in PHC format (ADR-018), about 100 characters. */
  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash!: string;

  @Column({ name: 'must_change_password', type: 'boolean' })
  mustChangePassword!: boolean;

  /** SQL-standard `timestamp with time zone`: an instant, whatever the server's zone. */
  @Column({ name: 'password_expires_at', type: 'timestamp with time zone', nullable: true })
  passwordExpiresAt!: Date | null;

  @Column({ name: 'onboarded_at', type: 'timestamp with time zone' })
  onboardedAt!: Date;
}
