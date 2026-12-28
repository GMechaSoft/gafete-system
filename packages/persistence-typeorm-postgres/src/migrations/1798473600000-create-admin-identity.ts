import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Administrative accounts, their passkeys and the installation record (ADR-013, ADR-014).
 * Generated from the entities with TypeORM's schema builder and reviewed (ADR-022 §3).
 */
export class CreateAdminIdentityMigration implements MigrationInterface {
  // TypeORM orders migrations by the 13-digit timestamp at the end of the name.
  readonly name = 'CreateAdminIdentity1798473600000';

  // eslint-disable-next-line id-length -- method name required by TypeORM's MigrationInterface
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "admin_users" (
        "id" uuid NOT NULL,
        "username" character varying(32) NOT NULL,
        "email" character varying(254) NOT NULL,
        "role" character varying(16) NOT NULL,
        "status" character varying(16) NOT NULL,
        "password_hash" character varying(255) NOT NULL,
        "must_change_password" boolean NOT NULL,
        "password_expires_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT "uq_admin_users_username" UNIQUE ("username"),
        CONSTRAINT "uq_admin_users_email" UNIQUE ("email"),
        CONSTRAINT "ck_admin_users_role" CHECK ("role" IN ('HR_VIEWER', 'HR_MANAGER', 'ADMINISTRATOR')),
        CONSTRAINT "ck_admin_users_status" CHECK ("status" IN ('PENDING', 'ENABLED', 'DISABLED')),
        CONSTRAINT "pk_admin_users" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "admin_passkeys" (
        "credential_id" character varying(1364) NOT NULL,
        "admin_user_id" uuid NOT NULL,
        "public_key" text NOT NULL,
        "signature_counter" bigint NOT NULL,
        "transports" text NOT NULL,
        "registered_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT "pk_admin_passkeys" PRIMARY KEY ("credential_id"),
        CONSTRAINT "fk_admin_passkeys_admin_user_id" FOREIGN KEY ("admin_user_id")
          REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "ix_admin_passkeys_admin_user_id" ON "admin_passkeys" ("admin_user_id")`,
    );
    await queryRunner.query(`
      CREATE TABLE "installation" (
        "id" integer NOT NULL,
        "setup_completed_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT "ck_installation_single_row" CHECK ("id" = 1),
        CONSTRAINT "pk_installation" PRIMARY KEY ("id")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "installation"`);
    await queryRunner.query(`DROP TABLE "admin_passkeys"`);
    await queryRunner.query(`DROP TABLE "admin_users"`);
  }
}
