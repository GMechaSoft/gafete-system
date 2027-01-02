import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { AdminUserEntity } from './admin-user.entity.js';

export const AdminSessionConstraints = {
  PRIMARY_KEY: 'pk_admin_sessions',
  TOKEN_HASH_UNIQUE: 'uq_admin_sessions_token_hash',
  ADMIN_USER_FOREIGN_KEY: 'fk_admin_sessions_admin_user_id',
  ADMIN_USER_INDEX: 'ix_admin_sessions_admin_user_id',
} as const;

/** SHA-256 in base64url without padding. */
const TOKEN_HASH_LENGTH = 43;

/** Row of an admin web session (ADR-015 §1). Revoking a session deletes its row. */
@Entity({ name: 'admin_sessions' })
@Unique(AdminSessionConstraints.TOKEN_HASH_UNIQUE, ['tokenHash'])
export class AdminSessionEntity {
  @PrimaryColumn({ type: 'uuid', primaryKeyConstraintName: AdminSessionConstraints.PRIMARY_KEY })
  id!: string;

  @Column({ name: 'token_hash', type: 'varchar', length: TOKEN_HASH_LENGTH })
  tokenHash!: string;

  @Index(AdminSessionConstraints.ADMIN_USER_INDEX)
  @Column({ name: 'admin_user_id', type: 'uuid' })
  adminUserId!: string;

  @ManyToOne(() => AdminUserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'admin_user_id',
    foreignKeyConstraintName: AdminSessionConstraints.ADMIN_USER_FOREIGN_KEY,
  })
  adminUser?: Relation<AdminUserEntity>;

  @Column({ name: 'keep_signed_in', type: 'boolean' })
  keepSignedIn!: boolean;

  @Column({ name: 'created_at', type: 'timestamp with time zone' })
  createdAt!: Date;

  @Column({ name: 'last_activity_at', type: 'timestamp with time zone' })
  lastActivityAt!: Date;

  @Column({ name: 'expires_at', type: 'timestamp with time zone' })
  expiresAt!: Date;

  @Column({ name: 'passkey_verified_at', type: 'timestamp with time zone' })
  passkeyVerifiedAt!: Date;
}
