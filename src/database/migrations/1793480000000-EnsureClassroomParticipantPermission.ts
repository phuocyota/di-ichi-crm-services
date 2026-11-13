import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Bù schema legacy trước bootstrap RLS; không sửa bảng đã tồn tại. */
export class EnsureClassroomParticipantPermission1793480000000 implements MigrationInterface {
  name = 'EnsureClassroomParticipantPermission1793480000000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`DO $$ BEGIN
      IF to_regclass('public.classroom_participant_permission') IS NULL THEN
        CREATE TABLE public.classroom_participant_permission (
          id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
          created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(),
          created_by uuid, updated_by uuid, scope_branch_id uuid,
          schedule_id uuid NOT NULL REFERENCES public.schedule(id) ON DELETE CASCADE,
          student_id uuid NOT NULL REFERENCES public.student(id) ON DELETE CASCADE,
          can_use_mic boolean NOT NULL DEFAULT true, can_use_camera boolean NOT NULL DEFAULT true,
          can_share_screen boolean NOT NULL DEFAULT false, can_write_board boolean NOT NULL DEFAULT false,
          can_control_board boolean NOT NULL DEFAULT false,
          CONSTRAINT uq_classroom_permission_schedule_student UNIQUE(schedule_id,student_id)
        );
        CREATE INDEX idx_classroom_permission_schedule ON public.classroom_participant_permission(schedule_id);
      END IF;
    END $$`);
  }
  async down(): Promise<void> {
    // Bảng có thể tồn tại trước migration; không được xóa schema/dữ liệu legacy.
  }
}
