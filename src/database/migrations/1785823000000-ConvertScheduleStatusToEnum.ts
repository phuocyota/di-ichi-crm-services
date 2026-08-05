import { MigrationInterface, QueryRunner } from 'typeorm';

export class ConvertScheduleStatusToEnum1785823000000 implements MigrationInterface {
  name = 'ConvertScheduleStatusToEnum1785823000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('schedule'))) return;

    const table = await queryRunner.getTable('schedule');
    const statusColumn = table?.findColumnByName('status');
    if (!statusColumn || statusColumn.type === 'enum') return;

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_type WHERE typname = 'schedule_status_enum'
        ) THEN
          CREATE TYPE "schedule_status_enum" AS ENUM (
            'active',
            'upcoming',
            'checked',
            'conflict',
            'cancelled',
            'makeup'
          );
        END IF;
      END
      $$
    `);
    await queryRunner.query(
      'ALTER TABLE "schedule" ALTER COLUMN "status" DROP DEFAULT',
    );
    await queryRunner.query(`
      ALTER TABLE "schedule"
      ALTER COLUMN "status" TYPE "schedule_status_enum"
      USING "status"::"schedule_status_enum"
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('schedule'))) return;

    const table = await queryRunner.getTable('schedule');
    const statusColumn = table?.findColumnByName('status');
    if (!statusColumn || statusColumn.type !== 'enum') return;

    await queryRunner.query(`
      ALTER TABLE "schedule"
      ALTER COLUMN "status" TYPE varchar
      USING "status"::text
    `);
    await queryRunner.query('DROP TYPE IF EXISTS "schedule_status_enum"');
  }
}
