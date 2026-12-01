import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Ghi hình lớp học online do giáo viên điều khiển (LiveKit Egress).
 * Bản ghi được giữ chỗ trước khi gọi Egress nên egress_id được phép NULL;
 * mỗi phiên chỉ có tối đa một bản ghi đang chạy (index duy nhất có điều kiện).
 */
export class AddClassroomRecordingControl1795046400000 implements MigrationInterface {
  name = 'AddClassroomRecordingControl1795046400000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE "livekit_recording" ALTER COLUMN "egress_id" DROP NOT NULL',
    );
    await q.query(`
      ALTER TABLE "livekit_recording"
        ADD COLUMN IF NOT EXISTS "schedule_id" uuid NULL,
        ADD COLUMN IF NOT EXISTS "file_path" text NULL,
        ADD COLUMN IF NOT EXISTS "size_bytes" bigint NULL,
        ADD COLUMN IF NOT EXISTS "duration_ms" bigint NULL,
        ADD COLUMN IF NOT EXISTS "started_by" uuid NULL,
        ADD COLUMN IF NOT EXISTS "stopped_by" uuid NULL,
        ADD COLUMN IF NOT EXISTS "stop_requested_at" timestamptz NULL,
        ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz NULL
    `);
    await q.query(`
      UPDATE "livekit_recording" r SET "schedule_id" = s."schedule_id"
      FROM "livekit_session" s
      WHERE r."livekit_session_id" = s."id" AND r."schedule_id" IS NULL
    `);
    await q.query(`
      DO $$ BEGIN
        ALTER TABLE "livekit_recording" ADD CONSTRAINT "fk_livekit_recording_schedule"
          FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE CASCADE;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    // Bản ghi cũ do webhook tạo có thể còn treo ở starting/active: giữ bản mới nhất mỗi phiên.
    await q.query(`
      UPDATE "livekit_recording" r SET "status" = 'failed',
        "error_message" = COALESCE(r."error_message", 'Đóng khi nâng cấp ghi hình lớp học')
      WHERE r."status" IN ('starting', 'active') AND EXISTS (
        SELECT 1 FROM "livekit_recording" n
        WHERE n."livekit_session_id" = r."livekit_session_id"
          AND n."status" IN ('starting', 'active')
          AND (n."created_at", n."id") > (r."created_at", r."id")
      )
    `);
    await q.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_livekit_recording_live_session"
      ON "livekit_recording" ("livekit_session_id")
      WHERE "status" IN ('starting', 'active') AND "deleted_at" IS NULL
    `);
    await q.query(`
      CREATE INDEX IF NOT EXISTS "idx_livekit_recording_schedule_created"
      ON "livekit_recording" ("schedule_id", "created_at")
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(
      'DROP INDEX IF EXISTS "idx_livekit_recording_schedule_created"',
    );
    await q.query('DROP INDEX IF EXISTS "uq_livekit_recording_live_session"');
    await q.query(
      'ALTER TABLE "livekit_recording" DROP CONSTRAINT IF EXISTS "fk_livekit_recording_schedule"',
    );
    await q.query('DELETE FROM "livekit_recording" WHERE "egress_id" IS NULL');
    await q.query(`
      ALTER TABLE "livekit_recording"
        DROP COLUMN IF EXISTS "deleted_at",
        DROP COLUMN IF EXISTS "stop_requested_at",
        DROP COLUMN IF EXISTS "stopped_by",
        DROP COLUMN IF EXISTS "started_by",
        DROP COLUMN IF EXISTS "duration_ms",
        DROP COLUMN IF EXISTS "size_bytes",
        DROP COLUMN IF EXISTS "file_path",
        DROP COLUMN IF EXISTS "schedule_id"
    `);
    await q.query(
      'ALTER TABLE "livekit_recording" ALTER COLUMN "egress_id" SET NOT NULL',
    );
  }
}
