import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStudentAssignedSale1793145600000 implements MigrationInterface {
  name = 'AddStudentAssignedSale1793145600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE public.student ADD COLUMN IF NOT EXISTS assigned_sale_user_id uuid`,
    );
    await queryRunner.query(`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_student_assigned_sale_user' AND conrelid = 'public.student'::regclass) THEN
        ALTER TABLE public.student ADD CONSTRAINT fk_student_assigned_sale_user
          FOREIGN KEY (assigned_sale_user_id) REFERENCES public."user"(id) ON DELETE SET NULL;
      END IF;
    END $$`);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_student_assigned_sale_user ON public.student(assigned_sale_user_id)`,
    );
    // Preserve existing Sale portfolios only. An admin creator is never backfilled as a Sale.
    await queryRunner.query(`UPDATE public.student student
      SET assigned_sale_user_id = owner.id
      FROM public."user" owner JOIN public.staff staff ON staff.id = owner.staff_id
      WHERE student.created_by = owner.id AND REGEXP_REPLACE(UPPER(BTRIM(staff.type)), '[[:space:]-]+', '_', 'g') = 'KINH_DOANH'
        AND staff.branch_id = student.branch_id AND staff.deleted_at IS NULL
        AND student.assigned_sale_user_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM public.user_role membership JOIN public.role ON role.id = membership.role_id WHERE membership.user_id = owner.id AND role.code = 'super_admin')`);
  }

  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Sale assignments contain business data. Restore a backup to revert this migration.',
      ),
    );
  }
}
