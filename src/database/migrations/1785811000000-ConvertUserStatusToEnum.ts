import { MigrationInterface, QueryRunner } from 'typeorm';

export class ConvertUserStatusToEnum1785811000000 implements MigrationInterface {
  name = 'ConvertUserStatusToEnum1785811000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('user'))) return;

    const table = await queryRunner.getTable('user');
    const statusColumn = table?.findColumnByName('status');
    if (!statusColumn || statusColumn.type === 'enum') return;

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_status_enum') THEN
          CREATE TYPE "user_status_enum" AS ENUM ('ACTIVE', 'INACTIVE');
        END IF;
      END
      $$
    `);
    await queryRunner.query(
      'ALTER TABLE "user" ALTER COLUMN "status" DROP DEFAULT',
    );
    await queryRunner.query(`
      ALTER TABLE "user"
      ALTER COLUMN "status" TYPE "user_status_enum"
      USING (
        CASE UPPER("status")
          WHEN 'ACTIVE' THEN 'ACTIVE'
          ELSE 'INACTIVE'
        END
      )::"user_status_enum"
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('user'))) return;

    const table = await queryRunner.getTable('user');
    const statusColumn = table?.findColumnByName('status');
    if (!statusColumn || statusColumn.type !== 'enum') return;

    await queryRunner.query(`
      ALTER TABLE "user"
      ALTER COLUMN "status" TYPE varchar
      USING "status"::text
    `);
    await queryRunner.query('DROP TYPE IF EXISTS "user_status_enum"');
  }
}
