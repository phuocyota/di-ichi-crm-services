import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCourseProgramDetails1792108800000 implements MigrationInterface {
  name = 'AddCourseProgramDetails1792108800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE public.course
        ADD COLUMN IF NOT EXISTS age_range varchar,
        ADD COLUMN IF NOT EXISTS duration varchar,
        ADD COLUMN IF NOT EXISTS output_certificate text,
        ADD COLUMN IF NOT EXISTS orientation text,
        ALTER COLUMN default_tuition_fee DROP NOT NULL
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Course program details may contain data. Restore a backup to revert this migration.',
    );
  }
}
