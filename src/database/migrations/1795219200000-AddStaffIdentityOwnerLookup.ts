import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Mã nhân viên và email là unique toàn hệ thống, còn RLS chỉ cho chi nhánh thấy dữ liệu của mình.
 * Hàm này tra người đang giữ mã/email trên mọi chi nhánh (tạm bỏ `crm.branch_id` trong lúc tra cứu)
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
    await q.query(
      'DROP FUNCTION IF EXISTS branch_security.staff_identity_owner(text, text, uuid)',
    );
  }
}
