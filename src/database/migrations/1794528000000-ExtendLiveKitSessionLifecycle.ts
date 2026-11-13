import type { MigrationInterface, QueryRunner } from 'typeorm';
export class ExtendLiveKitSessionLifecycle1794528000000 implements MigrationInterface {
  name = 'ExtendLiveKitSessionLifecycle1794528000000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE livekit_session
      ADD COLUMN started_by uuid, ADD COLUMN ended_by uuid, ADD COLUMN ended_reason varchar,
      ADD COLUMN finalized_at timestamptz, ADD COLUMN attendance_finalized_at timestamptz,
      ADD COLUMN waiting_room_enabled boolean NOT NULL DEFAULT false,
      ADD CONSTRAINT ck_livekit_finalized_ended CHECK(finalized_at IS NULL OR ended_at IS NOT NULL),
      ADD CONSTRAINT ck_livekit_ended_reason CHECK(ended_reason IN ('teacher_ended','room_empty','schedule_window','schedule_cancelled','admin_ended'))`);
    await q.query(`ALTER TABLE livekit_participant_session ADD COLUMN livekit_room_sid varchar, ADD COLUMN close_source varchar,
      ADD CONSTRAINT ck_livekit_close_source CHECK(close_source IN ('webhook','reconcile','session_end'))`);
    await q.query(
      'CREATE INDEX idx_livekit_connection_user_time ON livekit_participant_session(livekit_session_id,user_id,joined_at)',
    );
    await q.query(
      'CREATE INDEX idx_livekit_connection_open ON livekit_participant_session(livekit_session_id) WHERE left_at IS NULL',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    if (!q.isTransactionActive)
      throw new Error('Rollback cần transaction độc lập');
    await q.query('SET LOCAL row_security = off');
    const [context] = (await q.query(
      "SELECT NULLIF(current_setting('crm.branch_id',true),'') AS branch",
    )) as { branch: string | null }[];
    if (context.branch)
      throw new Error('Rollback phải chạy ngoài branch context');
    await q.query(
      'LOCK TABLE livekit_session, livekit_participant_session IN ACCESS EXCLUSIVE MODE',
    );
    const [data] = (await q.query(`SELECT
      EXISTS(SELECT 1 FROM livekit_session WHERE started_by IS NOT NULL OR ended_by IS NOT NULL
        OR ended_reason IS NOT NULL OR finalized_at IS NOT NULL OR attendance_finalized_at IS NOT NULL
        OR waiting_room_enabled IS DISTINCT FROM false)
      OR EXISTS(SELECT 1 FROM livekit_participant_session WHERE livekit_room_sid IS NOT NULL OR close_source IS NOT NULL)
      AS populated`)) as { populated: boolean }[];
    if (data.populated)
      throw new Error(
        'Online Classroom rollback refused: cần backup dữ liệu lifecycle',
      );
    await q.query('DROP INDEX idx_livekit_connection_open');
    await q.query('DROP INDEX idx_livekit_connection_user_time');
    await q.query(
      'ALTER TABLE livekit_participant_session DROP CONSTRAINT ck_livekit_close_source, DROP COLUMN close_source, DROP COLUMN livekit_room_sid',
    );
    await q.query(
      'ALTER TABLE livekit_session DROP CONSTRAINT ck_livekit_finalized_ended, DROP CONSTRAINT ck_livekit_ended_reason, DROP COLUMN started_by, DROP COLUMN ended_by, DROP COLUMN ended_reason, DROP COLUMN finalized_at, DROP COLUMN attendance_finalized_at, DROP COLUMN waiting_room_enabled',
    );
  }
}
