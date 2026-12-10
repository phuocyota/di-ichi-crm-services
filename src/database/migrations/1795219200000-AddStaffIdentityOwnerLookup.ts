import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Mã nhân viên và email là unique toàn hệ thống, còn RLS chỉ cho chi nhánh thấy dữ liệu của mình.
 * Hàm này tra người đang giữ mã/email trên mọi chi nhánh (`SET crm.branch_id = ''` chỉ trong hàm)
 * và chỉ trả vài cột nhận diện, để HRM báo rõ "trùng với ai" thay vì câu chung.
 */
export class AddStaffIdentityOwnerLookup1795219200000 implements MigrationInterface {
  name = 'AddStaffIdentityOwnerLookup1795219200000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE OR REPLACE FUNCTION branch_security.staff_identity_owner(
        p_code text, p_email text, p_except_staff uuid DEFAULT NULL)
      RETURNS TABLE(field text, owner_kind text, owner_code text, owner_name text,
                    owner_type text, owner_status text, branch_name text, deleted boolean)
      LANGUAGE sql STABLE
      SET crm.branch_id TO ''
      AS $fn$
        SELECT 'code', 'staff', s.code, s.name, s.type, s.status, b.name, s.deleted_at IS NOT NULL
          FROM public.staff s LEFT JOIN public.branch b ON b.id = s.branch_id
         WHERE p_code IS NOT NULL AND s.code = p_code
           AND (p_except_staff IS NULL OR s.id <> p_except_staff)
        UNION ALL
        SELECT 'email', 'staff', s.code, s.name, s.type, s.status, b.name, s.deleted_at IS NOT NULL
          FROM public.staff s LEFT JOIN public.branch b ON b.id = s.branch_id
         WHERE p_email IS NOT NULL AND lower(s.email) = lower(p_email)
           AND (p_except_staff IS NULL OR s.id <> p_except_staff)
        UNION ALL
        SELECT 'email',
               CASE WHEN u.staff_id IS NOT NULL THEN 'staff'
                    WHEN u.student_id IS NOT NULL THEN 'student' ELSE 'account' END,
               COALESCE(s.code, st.code), COALESCE(s.name, st.name),
               s.type, COALESCE(s.status, st.status), b.name,
               COALESCE(s.deleted_at, st.deleted_at) IS NOT NULL
          FROM public."user" u
          LEFT JOIN public.staff s ON s.id = u.staff_id
          LEFT JOIN public.student st ON st.id = u.student_id
          LEFT JOIN public.branch b ON b.id = COALESCE(s.branch_id, st.branch_id)
         WHERE p_email IS NOT NULL AND lower(u.email) = lower(p_email)
           AND (p_except_staff IS NULL OR u.staff_id IS DISTINCT FROM p_except_staff)
           -- Tài khoản của chính nhân sự đã trùng email ở trên: không lặp lại.
           AND NOT (u.staff_id IS NOT NULL AND COALESCE(lower(s.email) = lower(p_email), false))
      $fn$`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(
      'DROP FUNCTION IF EXISTS branch_security.staff_identity_owner(text, text, uuid)',
    );
  }
}
