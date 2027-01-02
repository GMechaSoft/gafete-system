import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Admin web sessions (ADR-015). Reviewed against the entities (ADR-022 §3). */
export class CreateAdminSessionsMigration implements MigrationInterface {
  // TypeORM orders migrations by the 13-digit timestamp at the end of the name.
  readonly name = 'CreateAdminSessions1798484400000';

  // eslint-disable-next-line id-length -- method name required by TypeORM's MigrationInterface
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "admin_sessions" (
        "id" uuid NOT NULL,
        "token_hash" character varying(43) NOT NULL,
        "admin_user_id" uuid NOT NULL,
        "keep_signed_in" boolean NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "last_activity_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "passkey_verified_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT "uq_admin_sessions_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "pk_admin_sessions" PRIMARY KEY ("id"),
        CONSTRAINT "fk_admin_sessions_admin_user_id" FOREIGN KEY ("admin_user_id")
          REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "ix_admin_sessions_admin_user_id" ON "admin_sessions" ("admin_user_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "admin_sessions"`);
  }
}
