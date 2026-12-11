import type { SqlRunner } from './branch-security';

// DR-01: chỉ các bảng của migration sau RLS này mới được phép chưa tồn tại.
const DEFERRED_FEATURES = [
  {
    label: 'Online Classroom',
    tables: ['online_session_participant', 'livekit_webhook_event'],
    migration: 'AddOnlineSessionParticipantAndWebhookEvent1794528000001',
  },
  {
    label: 'Shift Report',
    tables: ['shift_report_template', 'shift_report', 'shift_report_revision'],
    migration: 'AddShiftReportFoundation1793836800000',
  },
  {
    label: 'Work Attendance Check',
    tables: ['work_attendance_check'],
    migration: 'CreateWorkAttendanceCheck1794960000000',
  },
  {
    label: 'Homework Lesson',
    tables: ['homework_lesson', 'homework_learner', 'homework_answer'],
    migration: 'AddHomeworkLessons1794484800000',
  },
  {
    label: 'Classroom Live State',
    tables: ['classroom_live_state'],
    migration: 'AddClassroomLiveState1795392000000',
  },
];

export async function resolveBranchSecurityBootstrapTables(
  q: SqlRunner,
  names: string[],
): Promise<string[]> {
  const rows = (await q.query(
    `SELECT name, EXISTS (
       SELECT 1 FROM pg_class c
       WHERE c.oid=to_regclass('public.'||quote_ident(name)) AND c.relkind IN ('r','p')
     ) AS present FROM unnest($1::text[]) AS candidate(name)`,
    [names],
  )) as { name: string; present: boolean }[];
  const present = new Set(rows.filter((r) => r.present).map((r) => r.name));
  const missing = names.filter((name) => !present.has(name));
  if (!missing.length) return names;
  const unexpected = missing.filter(
    (name) =>
      !DEFERRED_FEATURES.some((feature) => feature.tables.includes(name)),
  );
  if (unexpected.length)
    throw new Error(
      `Missing legacy tables for branch security: ${unexpected.join(', ')}`,
    );
  const [state] = (await q.query(
    `SELECT to_regclass('public.migrations') IS NOT NULL AS ledger,
            to_regclass('branch_security.protected_table') IS NOT NULL AS registry`,
  )) as { ledger: boolean; registry: boolean }[];
  for (const feature of DEFERRED_FEATURES) {
    if (!missing.some((name) => feature.tables.includes(name))) continue;
    if (
      !feature.tables.every((name) => names.includes(name)) ||
      feature.tables.some((name) => present.has(name))
    )
      throw new Error(
        `Incomplete ${feature.label} schema during branch security bootstrap`,
      );
    if (state.ledger) {
      const applied = (await q.query(
        'SELECT 1 FROM public.migrations WHERE name=$1 LIMIT 1',
        [feature.migration],
      )) as unknown[];
      if (applied.length)
        throw new Error(
          `Applied ${feature.label} migration has missing tables`,
        );
    }
    if (state.registry) {
      const registered = (await q.query(
        'SELECT name FROM branch_security.protected_table WHERE name=ANY($1::text[])',
        [feature.tables],
      )) as unknown[];
      if (registered.length)
        throw new Error(`Protected ${feature.label} tables are missing`);
    }
  }
  // Không giảm coverage ở runtime: migration feature phải đăng ký đủ ba bảng sau đó.
  return names.filter((name) => present.has(name));
}
