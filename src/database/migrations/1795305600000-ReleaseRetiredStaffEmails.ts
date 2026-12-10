import type { MigrationInterface, QueryRunner } from 'typeorm';

const RETIRED = `(s.deleted_at IS NOT NULL OR lower(s.status) = 'inactive')`;

/**
 * Người nghỉ việc trả email: staff.email chỉ unique giữa nhân sự còn hoạt động, email tài khoản đã khóa
 * của người nghỉ đổi sang retired+<id>@invalid.local (email cũ lưu ở audit_log).
 * Mã nhân viên vẫn unique vĩnh viễn: người quay lại làm nhận hồ sơ + mã mới.
 */
export class ReleaseRetiredStaffEmails1795305600000 implements MigrationInterface {
  name = 'ReleaseRetiredStaffEmails1795305600000';

  async up(q: QueryRunner): Promise<void> {
    // Ràng buộc unique cũ trên staff(email): tên do TypeORM sinh nên tra theo cột.
    const constraints = (await q.query(`
      SELECT c.conname FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
      WHERE c.conrelid = 'public.staff'::regclass AND c.contype = 'u'
        AND a.attname = 'email' AND array_length(c.conkey, 1) = 1`)) as {
      conname: string;
    }[];
    for (const { conname } of constraints)
      await q.query(
        `ALTER TABLE public.staff DROP CONSTRAINT "${conname.replaceAll('"', '""')}"`,
      );
    const indexes = (await q.query(`
      SELECT i.relname FROM pg_index x
      JOIN pg_class i ON i.oid = x.indexrelid
      JOIN pg_attribute a ON a.attrelid = x.indrelid AND a.attnum = ANY(x.indkey)
      WHERE x.indrelid = 'public.staff'::regclass AND x.indisunique AND NOT x.indisprimary
        AND x.indnatts = 1 AND a.attname = 'email' AND x.indpred IS NULL`)) as {
      relname: string;
    }[];
    for (const { relname } of indexes)
      await q.query(`DROP INDEX public."${relname.replaceAll('"', '""')}"`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_email_active ON public.staff (email)
      WHERE deleted_at IS NULL AND lower(status) <> 'inactive'`);

    // Nhả email tài khoản đã khóa của người đã nghỉ trước đây; ghi lại email cũ.
    await q.query(`
      INSERT INTO public.audit_log (scope_branch_id, entity_type, entity_id, action, before_data, after_data, note)
      SELECT COALESCE(s.scope_branch_id, s.branch_id), 'user', u.id, 'account.email.release',
             jsonb_build_object('email', u.email, 'staffId', s.id),
             jsonb_build_object('email', 'retired+' || u.id || '@invalid.local'),
             'Nhả email tài khoản của nhân sự đã nghỉ việc (migration)'
        FROM public."user" u JOIN public.staff s ON s.id = u.staff_id
       WHERE ${RETIRED} AND u.locked_at IS NOT NULL
         AND u.email NOT LIKE 'retired+%@invalid.local'`);
    await q.query(`
      UPDATE public."user" u SET email = 'retired+' || u.id || '@invalid.local', updated_at = now()
        FROM public.staff s
       WHERE s.id = u.staff_id AND ${RETIRED} AND u.locked_at IS NOT NULL
         AND u.email NOT LIKE 'retired+%@invalid.local'`);

    // Tra cứu "trùng với ai": email của người đã nghỉ không còn giữ chỗ.
    await q.query(`
      CREATE OR REPLACE FUNCTION branch_security.staff_identity_owner(
        p_code text, p_email text, p_except_staff uuid DEFAULT NULL)
      RETURNS TABLE(field text, owner_kind text, owner_code text, owner_name text,
                    owner_type text, owner_status text, branch_name text, deleted boolean)
      LANGUAGE plpgsql VOLATILE
      AS $fn$
      DECLARE
        previous text := current_setting('crm.branch_id', true);
      BEGIN
        -- Bỏ phạm vi chi nhánh chỉ cho truy vấn tra cứu này rồi trả lại ngay
        -- (mệnh đề SET của hàm cần quyền superuser với biến tùy biến trên PG16).
        PERFORM set_config('crm.branch_id', '', true);
        RETURN QUERY
        SELECT 'code'::text, 'staff'::text, s.code::text, s.name::text, s.type::text, s.status::text, b.name::text, s.deleted_at IS NOT NULL
          FROM public.staff s LEFT JOIN public.branch b ON b.id = s.branch_id
         WHERE p_code IS NOT NULL AND s.code = p_code
           AND (p_except_staff IS NULL OR s.id <> p_except_staff)
        UNION ALL
        SELECT 'email'::text, 'staff'::text, s.code::text, s.name::text, s.type::text, s.status::text, b.name::text, s.deleted_at IS NOT NULL
          FROM public.staff s LEFT JOIN public.branch b ON b.id = s.branch_id
         WHERE p_email IS NOT NULL AND lower(s.email) = lower(p_email)
           AND s.deleted_at IS NULL AND lower(s.status) <> 'inactive'
           AND (p_except_staff IS NULL OR s.id <> p_except_staff)
        UNION ALL
        SELECT 'email'::text,
               (CASE WHEN u.staff_id IS NOT NULL THEN 'staff'
                    WHEN u.student_id IS NOT NULL THEN 'student' ELSE 'account' END)::text,
               COALESCE(s.code, st.code)::text, COALESCE(s.name, st.name)::text,
               s.type::text, COALESCE(s.status, st.status)::text, b.name::text,
               COALESCE(s.deleted_at, st.deleted_at) IS NOT NULL
          FROM public."user" u
          LEFT JOIN public.staff s ON s.id = u.staff_id
          LEFT JOIN public.student st ON st.id = u.student_id
          LEFT JOIN public.branch b ON b.id = COALESCE(s.branch_id, st.branch_id)
         WHERE p_email IS NOT NULL AND lower(u.email) = lower(p_email)
           AND (p_except_staff IS NULL OR u.staff_id IS DISTINCT FROM p_except_staff)
           -- Tài khoản của chính nhân sự đã trùng email ở trên: không lặp lại.
           AND NOT (u.staff_id IS NOT NULL AND COALESCE(lower(s.email) = lower(p_email), false));
        PERFORM set_config('crm.branch_id', COALESCE(previous, ''), true);
      END
      $fn$`);
  }

  async down(q: QueryRunner): Promise<void> {
    // Email tài khoản đã nhả không tự khôi phục (xem audit_log action = 'account.email.release').
    await q.query('DROP INDEX IF EXISTS public.uq_staff_email_active');
    await q.query(
      'ALTER TABLE public.staff ADD CONSTRAINT "UQ_staff_email" UNIQUE (email)',
    );
  }
}
