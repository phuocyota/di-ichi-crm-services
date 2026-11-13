import { registerBranchSecurityTables } from '../branch-security-table';
import type { MigrationInterface, QueryRunner } from 'typeorm';
const actors = [
  ['livekit_session', 'started_by', 'fk_online_session_started_by'],
  ['livekit_session', 'ended_by', 'fk_online_session_ended_by'],
  [
    'online_session_participant',
    'admission_decided_by',
    'fk_online_participant_decided_by',
  ],
] as const;
export class AddOnlineActorForeignKeys1794528000002 implements MigrationInterface {
  name = 'AddOnlineActorForeignKeys1794528000002';
  async up(q: QueryRunner): Promise<void> {
    // Không xóa actor không hợp lệ: migration dừng để operator xử lý dữ liệu.
    for (const [table, column, constraint] of actors) {
      await q.query(
        `ALTER TABLE public.${table} ADD CONSTRAINT ${constraint} FOREIGN KEY (${column}) REFERENCES public."user"(id) ON DELETE SET NULL NOT VALID`,
      );
      await q.query(
        `ALTER TABLE public.${table} VALIDATE CONSTRAINT ${constraint}`,
      );
    }
    await registerBranchSecurityTables(q, [
      'livekit_session',
      'online_session_participant',
    ]);
  }
  async down(q: QueryRunner): Promise<void> {
    for (const [table, column, constraint] of [...actors].reverse()) {
      await q.query(
        `ALTER TABLE public.${table} DROP CONSTRAINT ${constraint}`,
      );
      await q.query(
        'DELETE FROM branch_security.reference_rule WHERE source_table=$1 AND source_column=$2',
        [table, column],
      );
    }
  }
}
