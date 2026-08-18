import { MigrationInterface, QueryRunner } from 'typeorm';

export class BackfillNullStudentStatus1785826500000
  implements MigrationInterface
{
  name = 'BackfillNullStudentStatus1785826500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('student'))) return;

    const studentTable = await queryRunner.getTable('student');
    if (!studentTable?.findColumnByName('status')) return;

    await queryRunner.query(`
      UPDATE "student"
      SET "status" = 'trial'
      WHERE "status" IS NULL
    `);
  }

  async down(): Promise<void> {
    // The previous NULL values cannot be identified safely after backfilling.
  }
}
