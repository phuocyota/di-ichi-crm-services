import { MigrationInterface, QueryRunner } from 'typeorm';
export class AddClassPlannedSchedule1793664000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE public."class" ADD COLUMN IF NOT EXISTS planned_schedule jsonb NULL',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE public."class" DROP COLUMN IF EXISTS planned_schedule',
    );
  }
}
