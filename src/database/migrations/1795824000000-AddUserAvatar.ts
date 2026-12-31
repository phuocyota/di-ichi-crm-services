import type { MigrationInterface, QueryRunner } from 'typeorm';

// Ảnh đại diện của tài khoản (id tệp trong file_object). RLS và quyền bảng hiện có áp dụng nguyên.
export class AddUserAvatar1795824000000 implements MigrationInterface {
  name = 'AddUserAvatar1795824000000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE public."user" ADD COLUMN IF NOT EXISTS avatar_file_id uuid',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE public."user" DROP COLUMN IF EXISTS avatar_file_id',
    );
  }
}
