import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Collaborators table (RF-11, ADR-021). Generated from the entities with TypeORM's schema
 * builder and reviewed; the integration suite checks that no drift remains (ADR-022 §3).
 */
export class CreateCollaboratorsMigration implements MigrationInterface {
  // TypeORM orders migrations by the 13-digit timestamp at the end of the name.
  readonly name = 'CreateCollaborators1796515200000';

  // eslint-disable-next-line id-length -- method name required by TypeORM's MigrationInterface
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "collaborators" (
        "id" uuid NOT NULL,
        "username" character varying(32) NOT NULL,
        "given_names" character varying(100) NOT NULL,
        "family_names" character varying(100) NOT NULL,
        "corporate_email" character varying(254) NOT NULL,
        "employee_number" character varying(32) NOT NULL,
        "job_title" character varying(100) NOT NULL,
        "status" character varying(16) NOT NULL,
        "password_hash" character varying(255) NOT NULL,
        "must_change_password" boolean NOT NULL,
        "password_expires_at" TIMESTAMP WITH TIME ZONE,
        "onboarded_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT "uq_collaborators_username" UNIQUE ("username"),
        CONSTRAINT "uq_collaborators_corporate_email" UNIQUE ("corporate_email"),
        CONSTRAINT "uq_collaborators_employee_number" UNIQUE ("employee_number"),
        CONSTRAINT "ck_collaborators_status" CHECK ("status" IN ('ACTIVE', 'SUSPENDED', 'RETIRED')),
        CONSTRAINT "pk_collaborators" PRIMARY KEY ("id")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "collaborators"`);
  }
}
