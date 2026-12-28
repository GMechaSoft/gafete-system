import { Check, Column, Entity, PrimaryColumn } from 'typeorm';

export const InstallationConstraints = {
  PRIMARY_KEY: 'pk_installation',
  SINGLE_ROW_CHECK: 'ck_installation_single_row',
} as const;

/** The only id the table accepts. */
export const INSTALLATION_ID = 1;

/** The single record of this installation; its row appears when setup completes (ADR-014 §6). */
@Entity({ name: 'installation' })
@Check(InstallationConstraints.SINGLE_ROW_CHECK, `"id" = ${String(INSTALLATION_ID)}`)
export class InstallationEntity {
  @PrimaryColumn({
    type: 'integer',
    primaryKeyConstraintName: InstallationConstraints.PRIMARY_KEY,
  })
  id!: number;

  @Column({ name: 'setup_completed_at', type: 'timestamp with time zone' })
  setupCompletedAt!: Date;
}
