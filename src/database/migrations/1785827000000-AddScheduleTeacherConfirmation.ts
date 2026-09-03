import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddScheduleTeacherConfirmation1785827000000 implements MigrationInterface {
  name = 'AddScheduleTeacherConfirmation1785827000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('schedule'))) return;
    await queryRunner.query(`
      ALTER TABLE "schedule"
      ADD COLUMN IF NOT EXISTS "teacher_confirmed_at" timestamptz,
      ADD COLUMN IF NOT EXISTS "teacher_confirmed_by" uuid,
      ADD COLUMN IF NOT EXISTS "livekit_room_created_at" timestamptz
    `);
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint constraint_info
          JOIN pg_class table_info
            ON table_info.oid = constraint_info.conrelid
          JOIN pg_attribute column_info
            ON column_info.attrelid = table_info.oid
            AND column_info.attnum = ANY(constraint_info.conkey)
          WHERE constraint_info.contype = 'f'
            AND table_info.relname = 'schedule'
            AND column_info.attname = 'teacher_confirmed_by'
        ) THEN
          ALTER TABLE "schedule"
          ADD CONSTRAINT "fk_schedule_teacher_confirmed_by"
          FOREIGN KEY ("teacher_confirmed_by") REFERENCES "user"("id")
          ON DELETE SET NULL;
        END IF;
      END
      $$
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('schedule'))) return;
    await queryRunner.query(
      'ALTER TABLE "schedule" DROP CONSTRAINT IF EXISTS "fk_schedule_teacher_confirmed_by"',
    );
    await queryRunner.query(`
      ALTER TABLE "schedule"
      DROP COLUMN IF EXISTS "livekit_room_created_at",
      DROP COLUMN IF EXISTS "teacher_confirmed_by",
      DROP COLUMN IF EXISTS "teacher_confirmed_at"
    `);
  }
}
