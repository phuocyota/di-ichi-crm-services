import { MigrationInterface, QueryRunner } from 'typeorm';

export class HardenAccountIdentity1793404800000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    // Abort before normalizing anything if legacy rows share the same login identity.
    const conflicts = (await q.query(
      `SELECT LOWER(BTRIM(email)) AS email FROM "user" GROUP BY LOWER(BTRIM(email)) HAVING COUNT(*) > 1`,
    )) as { email: string }[];
    if (conflicts.length)
      throw new Error(
        'Có email tài khoản trùng nhau sau chuẩn hóa; cần xử lý thủ công trước khi chạy migration. Không tự gộp hoặc xóa tài khoản.',
      );
    await q.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_user_email_normalized ON "user" (LOWER(BTRIM(email)))`,
    );
    await q.query(
      `UPDATE "user" SET email = LOWER(BTRIM(email)) WHERE email <> LOWER(BTRIM(email))`,
    );
    await q.query(
      `UPDATE student s SET email = u.email FROM "user" u WHERE u.student_id = s.id AND s.email IS DISTINCT FROM u.email`,
    );
    await q.query(
      `ALTER TABLE "user" ADD COLUMN IF NOT EXISTS token_version integer NOT NULL DEFAULT 0`,
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP INDEX IF EXISTS uq_user_email_normalized');
    await q.query('ALTER TABLE "user" DROP COLUMN IF EXISTS token_version');
  }
}
