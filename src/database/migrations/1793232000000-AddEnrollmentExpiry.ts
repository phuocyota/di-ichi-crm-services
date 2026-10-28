import { MigrationInterface, QueryRunner } from 'typeorm';
export class AddEnrollmentExpiry1793232000000 implements MigrationInterface {
  name = 'AddEnrollmentExpiry1793232000000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE public.enrollment ADD COLUMN IF NOT EXISTS expires_at date',
    );
  }
  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Enrollment expiry contains business data. Restore a backup to revert.',
      ),
    );
  }
}
