import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { AdminUserEntity } from './admin-user.entity.js';

export const AdminPasskeyConstraints = {
  PRIMARY_KEY: 'pk_admin_passkeys',
  ADMIN_USER_FOREIGN_KEY: 'fk_admin_passkeys_admin_user_id',
  ADMIN_USER_INDEX: 'ix_admin_passkeys_admin_user_id',
} as const;

/** WebAuthn ids have at most 1,023 bytes: 1,364 characters in base64url. */
const CREDENTIAL_ID_MAX_LENGTH = 1_364;

/** Row of a passkey (ADR-013 §3). Public material only. */
@Entity({ name: 'admin_passkeys' })
export class AdminPasskeyEntity {
  @PrimaryColumn({
    name: 'credential_id',
    type: 'varchar',
    length: CREDENTIAL_ID_MAX_LENGTH,
    primaryKeyConstraintName: AdminPasskeyConstraints.PRIMARY_KEY,
  })
  credentialId!: string;

  @Index(AdminPasskeyConstraints.ADMIN_USER_INDEX)
  @Column({ name: 'admin_user_id', type: 'uuid' })
  adminUserId!: string;

  @ManyToOne(() => AdminUserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'admin_user_id',
    foreignKeyConstraintName: AdminPasskeyConstraints.ADMIN_USER_FOREIGN_KEY,
  })
  adminUser?: Relation<AdminUserEntity>;

  /** COSE key in base64url; post-quantum keys exceed 1,700 characters. */
  @Column({ name: 'public_key', type: 'text' })
  publicKey!: string;

  /** Unsigned 32-bit, so it does not fit `integer`. Drivers return `bigint` as a string. */
  @Column({
    name: 'signature_counter',
    type: 'bigint',
    transformer: { to: (value: number) => value, from: (value: string) => Number(value) },
  })
  signatureCounter!: number;

  /** Comma-separated WebAuthn transports. */
  @Column({ type: 'simple-array' })
  transports!: string[];

  @Column({ name: 'registered_at', type: 'timestamp with time zone' })
  registeredAt!: Date;
}
