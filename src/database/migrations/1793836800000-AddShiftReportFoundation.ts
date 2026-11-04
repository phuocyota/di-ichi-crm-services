import { MigrationInterface, QueryRunner } from 'typeorm';
import { registerBranchSecurityTables } from '../branch-security-table';

// Snapshot DDL/permission của migration; không đọc registry nghiệp vụ có thể đổi.
const TABLES = [
  'shift_report_template',
  'shift_report',
  'shift_report_revision',
];
const AUDIT_COLUMNS = `
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_branch_id uuid NOT NULL REFERENCES public.branch(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid, updated_by uuid`;

export class AddShiftReportFoundation1793836800000 implements MigrationInterface {
  name = 'AddShiftReportFoundation1793836800000';

  async up(q: QueryRunner): Promise<void> {
    await this.assertUnscoped(q);
    await q.query(`CREATE TABLE public.shift_report_template (
      ${AUDIT_COLUMNS},
      department_id uuid NOT NULL REFERENCES public.department(id) ON DELETE RESTRICT,
      code varchar(64) NOT NULL, version integer NOT NULL, lock_version integer NOT NULL DEFAULT 1,
      name varchar(200) NOT NULL, status varchar(24) NOT NULL DEFAULT 'draft',
      definition jsonb NOT NULL, published_at timestamptz, definition_hash varchar(64),
      CONSTRAINT uq_shift_report_template_version UNIQUE(scope_branch_id,department_id,code,version),
      CONSTRAINT ck_shift_report_template_code CHECK(code ~ '^[A-Z][A-Z0-9_]{0,63}$'),
      CONSTRAINT ck_shift_report_template_version CHECK(version>=1 AND lock_version>=1),
      CONSTRAINT ck_shift_report_template_name CHECK(length(btrim(name))>0),
      CONSTRAINT ck_shift_report_template_status CHECK(status IN ('draft','published','retired')),
      CONSTRAINT ck_shift_report_template_definition CHECK(jsonb_typeof(definition)='object' AND definition->'schemaVersion' IS NOT DISTINCT FROM '1'::jsonb AND octet_length(definition::text)<=65536),
      CONSTRAINT ck_shift_report_template_publication CHECK(
        (status='draft' AND published_at IS NULL AND definition_hash IS NULL) OR
        (status IN ('published','retired') AND published_at IS NOT NULL AND definition_hash IS NOT NULL AND definition_hash ~ '^[0-9a-f]{64}$'))
    )`);
    await q.query(
      `CREATE UNIQUE INDEX uq_shift_report_template_published ON public.shift_report_template(scope_branch_id,department_id,code) WHERE status='published'`,
    );
    await q.query(
      `CREATE INDEX idx_shift_report_template_scope ON public.shift_report_template(scope_branch_id,department_id,status,code)`,
    );

    await q.query(`CREATE TABLE public.shift_report (
      ${AUDIT_COLUMNS},
      owner_staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
      owner_user_id uuid NOT NULL REFERENCES public."user"(id) ON DELETE RESTRICT,
      department_id uuid NOT NULL REFERENCES public.department(id) ON DELETE RESTRICT,
      template_id uuid NOT NULL REFERENCES public.shift_report_template(id) ON DELETE RESTRICT,
      work_date date NOT NULL, shift_code varchar(32) NOT NULL, timezone varchar(64) NOT NULL,
      period_start_at timestamptz NOT NULL, period_end_at timestamptz NOT NULL,
      status varchar(24) NOT NULL DEFAULT 'draft', version integer NOT NULL DEFAULT 1,
      submission_no integer NOT NULL DEFAULT 0, last_submitted_at timestamptz,
      context_snapshot jsonb NOT NULL, draft_payload jsonb NOT NULL,
      CONSTRAINT uq_shift_report_staff_date_shift UNIQUE(scope_branch_id,owner_staff_id,work_date,shift_code),
      CONSTRAINT ck_shift_report_shift_code CHECK(shift_code ~ '^[A-Z][A-Z0-9_]{0,31}$'),
      CONSTRAINT ck_shift_report_timezone CHECK(timezone='Asia/Ho_Chi_Minh'),
      CONSTRAINT ck_shift_report_period CHECK(period_end_at>period_start_at AND period_end_at<=period_start_at+interval '24 hours'),
      CONSTRAINT ck_shift_report_version CHECK(version>=1 AND submission_no>=0),
      CONSTRAINT ck_shift_report_status CHECK(status IN ('draft','submitted','changes_requested','approved')),
      CONSTRAINT ck_shift_report_submission CHECK(
        (status='draft' AND submission_no=0 AND last_submitted_at IS NULL) OR
        (status<>'draft' AND submission_no>0 AND last_submitted_at IS NOT NULL)),
      CONSTRAINT ck_shift_report_context CHECK(jsonb_typeof(context_snapshot)='object' AND context_snapshot->'schemaVersion' IS NOT DISTINCT FROM '1'::jsonb AND octet_length(context_snapshot::text)<=16384),
      CONSTRAINT ck_shift_report_draft CHECK(jsonb_typeof(draft_payload)='object' AND draft_payload->'schemaVersion' IS NOT DISTINCT FROM '1'::jsonb AND octet_length(draft_payload::text)<=65536)
    )`);
    await q.query(
      `CREATE INDEX idx_shift_report_owner_date ON public.shift_report(scope_branch_id,owner_staff_id,work_date DESC,id)`,
    );
    await q.query(
      `CREATE INDEX idx_shift_report_department_date ON public.shift_report(scope_branch_id,department_id,work_date DESC,id)`,
    );
    await q.query(
      `CREATE INDEX idx_shift_report_review_queue ON public.shift_report(scope_branch_id,department_id,work_date,id) WHERE status='submitted'`,
    );

    await q.query(`CREATE TABLE public.shift_report_revision (
      ${AUDIT_COLUMNS},
      report_id uuid NOT NULL REFERENCES public.shift_report(id) ON DELETE RESTRICT,
      revision_no integer NOT NULL, submitted_from_version integer NOT NULL,
      submit_request_id uuid NOT NULL,
      submitted_by_user_id uuid NOT NULL REFERENCES public."user"(id) ON DELETE RESTRICT,
      submitted_at timestamptz NOT NULL, snapshot jsonb NOT NULL, snapshot_hash varchar(64) NOT NULL,
      review_status varchar(24) NOT NULL DEFAULT 'pending', review_request_id uuid,
      reviewer_user_id uuid REFERENCES public."user"(id) ON DELETE RESTRICT,
      reviewed_at timestamptz, review_comment text, review_assessment jsonb, reviewer_snapshot jsonb,
      reviewed_from_version integer, review_fingerprint varchar(64),
      CONSTRAINT uq_shift_report_revision_number UNIQUE(report_id,revision_no),
      CONSTRAINT uq_shift_report_submit_request UNIQUE(report_id,submit_request_id),
      CONSTRAINT ck_shift_report_revision_number CHECK(revision_no>=1 AND submitted_from_version>=1),
      CONSTRAINT ck_shift_report_revision_snapshot CHECK(jsonb_typeof(snapshot)='object' AND snapshot->'schemaVersion' IS NOT DISTINCT FROM '1'::jsonb AND octet_length(snapshot::text)<=262144),
      CONSTRAINT ck_shift_report_revision_hash CHECK(snapshot_hash ~ '^[0-9a-f]{64}$'),
      CONSTRAINT ck_shift_report_review_status CHECK(review_status IN ('pending','approved','changes_requested')),
      CONSTRAINT ck_shift_report_review_metadata CHECK(
        (review_status='pending' AND review_request_id IS NULL AND reviewer_user_id IS NULL AND reviewed_at IS NULL
          AND review_comment IS NULL AND review_assessment IS NULL AND reviewer_snapshot IS NULL
          AND reviewed_from_version IS NULL AND review_fingerprint IS NULL) OR
        (review_status<>'pending' AND review_request_id IS NOT NULL AND reviewer_user_id IS NOT NULL AND reviewed_at IS NOT NULL
          AND reviewer_snapshot IS NOT NULL AND reviewed_from_version IS NOT NULL AND reviewed_from_version>=1
          AND review_fingerprint IS NOT NULL AND review_fingerprint ~ '^[0-9a-f]{64}$'
          AND reviewed_at>=submitted_at AND reviewer_user_id<>submitted_by_user_id)),
      CONSTRAINT ck_shift_report_review_comment CHECK(review_comment IS NULL OR length(review_comment)<=4000),
      CONSTRAINT ck_shift_report_revision_reason CHECK(review_status<>'changes_requested' OR (review_comment IS NOT NULL AND length(btrim(review_comment))>0)),
      CONSTRAINT ck_shift_report_review_assessment CHECK(review_assessment IS NULL OR (jsonb_typeof(review_assessment)='object' AND octet_length(review_assessment::text)<=16384)),
      CONSTRAINT ck_shift_report_reviewer_snapshot CHECK(reviewer_snapshot IS NULL OR (jsonb_typeof(reviewer_snapshot)='object' AND octet_length(reviewer_snapshot::text)<=16384))
    )`);
    await q.query(
      `CREATE UNIQUE INDEX uq_shift_report_review_request ON public.shift_report_revision(report_id,review_request_id) WHERE review_request_id IS NOT NULL`,
    );
    await q.query(
      `CREATE INDEX idx_shift_report_revision_history ON public.shift_report_revision(scope_branch_id,report_id,revision_no DESC)`,
    );

    await registerBranchSecurityTables(q, TABLES);
    await this.seedPermissions(q);
  }

  private async assertUnscoped(q: QueryRunner) {
    const [scope] = (await q.query(
      `SELECT NULLIF(current_setting('crm.branch_id',true),'') IS NOT NULL AS scoped`,
    )) as { scoped: boolean }[];
    if (scope?.scoped)
      throw new Error(
        'Shift Report migration requires an unscoped migration connection',
      );
  }

  private async seedPermissions(q: QueryRunner) {
    const definitions = [
      ['shiftReport.read', 'Xem báo cáo cuối ca'],
      ['shiftReport.create', 'Tạo báo cáo cuối ca'],
      ['shiftReport.update', 'Sửa bản nháp báo cáo cuối ca'],
      ['shiftReport.submit', 'Gửi báo cáo cuối ca'],
      ['shiftReport.review', 'Duyệt báo cáo cuối ca'],
      ['shiftReport.readDepartment', 'Xem báo cáo cuối ca của bộ phận'],
      ['shiftReport.readBranch', 'Xem báo cáo cuối ca của chi nhánh'],
      ['shiftReportTemplate.read', 'Xem mẫu báo cáo cuối ca'],
      ['shiftReportTemplate.manage', 'Quản lý mẫu báo cáo cuối ca'],
    ];
    const conflicts = (await q.query(
      'SELECT code FROM public.permission WHERE code=ANY($1::text[]) AND scope_branch_id IS NOT NULL',
      [definitions.map(([code]) => code)],
    )) as unknown[];
    if (conflicts.length)
      throw new Error(
        'Feature permission codes conflict with branch-owned permissions',
      );
    for (const [code, name] of definitions) {
      await q.query(
        `INSERT INTO public.permission(id,code,name,scope_branch_id) VALUES(gen_random_uuid(),$1,$2,NULL) ON CONFLICT(code) DO UPDATE SET name=EXCLUDED.name`,
        [code, name],
      );
      await q.query(
        `INSERT INTO public.role_permission(id,role_id,permission_id,scope_branch_id)
        SELECT gen_random_uuid(),r.id,p.id,NULL FROM public.role r CROSS JOIN public.permission p
        WHERE r.code='super_admin' AND p.code=$1 ON CONFLICT(role_id,permission_id) DO NOTHING`,
        [code],
      );
    }
  }

  async down(q: QueryRunner): Promise<void> {
    await this.assertUnscoped(q);
    for (const table of TABLES) {
      const rows = (await q.query(
        `SELECT 1 FROM public.${table} LIMIT 1`,
      )) as unknown[];
      if (rows.length)
        throw new Error(
          'Shift Report rollback refused: preserve templates and submission history',
        );
    }
    await q.query(
      `DELETE FROM branch_security.reference_rule WHERE source_table=ANY($1::text[]) OR target_table=ANY($1::text[])`,
      [TABLES],
    );
    await q.query(
      `DELETE FROM branch_security.protected_table WHERE name=ANY($1::text[])`,
      [TABLES],
    );
    for (const table of [...TABLES].reverse())
      await q.query(`DROP TABLE public.${table}`);
    for (const name of [
      'shift_report_check_consistency',
      'shift_report_revision_guard',
      'shift_report_header_guard',
      'shift_report_template_guard',
    ])
      await q.query(`DROP FUNCTION IF EXISTS public.${name}()`);
    // Giữ permission/grants: có thể đã được admin cấu hình; rollback schema không thu hồi quyền ngoài ý muốn.
  }
}
