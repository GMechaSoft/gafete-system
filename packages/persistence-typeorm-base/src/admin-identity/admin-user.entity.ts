import {
  AccountIdentifierLimits,
  AdminUserStatuses,
  AdministrativeRoles,
  type AdminUserStatus,
  type AdministrativeRole,
} from '@core/domain';
import { Check, Column, Entity, PrimaryColumn, Unique } from 'typeorm';

/** Constraint names, shared by the entity and the repository's error translation. */
export const AdminUserConstraints = {
  PRIMARY_KEY: 'pk_admin_users',
  USERNAME_UNIQUE: 'uq_admin_users_username',
  EMAIL_UNIQUE: 'uq_admin_users_email',
  ROLE_CHECK: 'ck_admin_users_role',
  STATUS_CHECK: 'ck_admin_users_status',
} as const;

const quotedList = (values: readonly string[]): string =>
  values.map((value) => `'${value}'`).join(', ');

/** Row of an administrative account (RF-11). Username and e-mail are stored in lower case. */
@Entity({ name: 'admin_users' })
@Unique(AdminUserConstraints.USERNAME_UNIQUE, ['username'])
@Unique(AdminUserConstraints.EMAIL_UNIQUE, ['email'])
@Check(
  AdminUserConstraints.ROLE_CHECK,
  `"role" IN (${quotedList(Object.values(AdministrativeRoles))})`,
)
@Check(
  AdminUserConstraints.STATUS_CHECK,
  `"status" IN (${quotedList(Object.values(AdminUserStatuses))})`,
)
export class AdminUserEntity {
  @PrimaryColumn({ type: 'uuid', primaryKeyConstraintName: AdminUserConstraints.PRIMARY_KEY })
  id!: string;

  @Column({ type: 'varchar', length: AccountIdentifierLimits.USERNAME_MAX_LENGTH })
  username!: string;

  @Column({ type: 'varchar', length: AccountIdentifierLimits.EMAIL_MAX_LENGTH })
  email!: string;

  @Column({ type: 'varchar', length: 16 })
  role!: AdministrativeRole;

  @Column({ type: 'varchar', length: 16 })
  status!: AdminUserStatus;

  /** Argon2id in PHC format (ADR-018), about 100 characters. */
  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash!: string;

  @Column({ name: 'must_change_password', type: 'boolean' })
  mustChangePassword!: boolean;

  @Column({ name: 'password_expires_at', type: 'timestamp with time zone', nullable: true })
  passwordExpiresAt!: Date | null;

  @Column({ name: 'created_at', type: 'timestamp with time zone' })
  createdAt!: Date;
}
