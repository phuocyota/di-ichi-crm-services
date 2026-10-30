import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCrmWorkspaceRecord1793491200000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`CREATE TABLE IF NOT EXISTS crm_workspace_record (
      id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(),
      created_by uuid, updated_by uuid, kind varchar NOT NULL, name varchar NOT NULL,
      status varchar NOT NULL DEFAULT 'active', content jsonb NOT NULL DEFAULT '{}'::jsonb
    )`);
    await runner.query(
      `CREATE INDEX IF NOT EXISTS idx_crm_workspace_kind ON crm_workspace_record(kind)`,
    );
  }
  async down(runner: QueryRunner): Promise<void> {
    await runner.query('DROP TABLE crm_workspace_record');
  }
}
