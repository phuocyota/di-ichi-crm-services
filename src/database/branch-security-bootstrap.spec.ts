import { resolveBranchSecurityBootstrapTables } from './branch-security-bootstrap';
import type { SqlRunner } from './branch-security';
const tables = [
  'branch',
  'homework_lesson',
  'homework_learner',
  'homework_answer',
];
function runner(
  present: string[],
  applied = false,
  registered = false,
): SqlRunner {
  return {
    query: jest.fn((sql: string) =>
      Promise.resolve(
        (() => {
          if (sql.includes('unnest'))
            return tables.map((name) => ({
              name,
              present: present.includes(name),
            }));
          if (sql.includes('AS ledger'))
            return [{ ledger: true, registry: true }];
          if (sql.includes('public.migrations')) return applied ? [{}] : [];
          return registered ? [{ name: 'homework_lesson' }] : [];
        })(),
      ),
    ),
  };
}
it('defers only a complete unapplied homework schema; applied, partial and protected schemas fail closed', async () => {
  await expect(
    resolveBranchSecurityBootstrapTables(runner(['branch']), tables),
  ).resolves.toEqual(['branch']);
  await expect(
    resolveBranchSecurityBootstrapTables(runner(['branch'], true), tables),
  ).rejects.toThrow('Applied Homework Lesson');
  await expect(
    resolveBranchSecurityBootstrapTables(
      runner(['branch'], false, true),
      tables,
    ),
  ).rejects.toThrow('Protected Homework Lesson');
  await expect(
    resolveBranchSecurityBootstrapTables(
      runner(['branch', 'homework_lesson']),
      tables,
    ),
  ).rejects.toThrow('Incomplete Homework Lesson');
  await expect(
    resolveBranchSecurityBootstrapTables(runner(['branch']), [
      ...tables,
      'missing_legacy',
    ]),
  ).rejects.toThrow('Missing legacy tables');
});

it('defers Online Classroom only before its migration and rejects applied, partial or registered schema drift', async () => {
  const names = [
    'branch',
    'online_session_participant',
    'livekit_webhook_event',
  ];
  const runner = (
    present: string[],
    applied = false,
    registered = false,
  ): SqlRunner => ({
    query: jest.fn((sql: string) =>
      Promise.resolve(
        sql.includes('unnest')
          ? names.map((name) => ({ name, present: present.includes(name) }))
          : sql.includes('AS ledger')
            ? [{ ledger: true, registry: true }]
            : sql.includes('public.migrations')
              ? applied
                ? [{}]
                : []
              : registered
                ? [{}]
                : [],
      ),
    ),
  });
  await expect(
    resolveBranchSecurityBootstrapTables(runner(['branch']), names),
  ).resolves.toEqual(['branch']);
  await expect(
    resolveBranchSecurityBootstrapTables(runner(['branch'], true), names),
  ).rejects.toThrow('Applied Online Classroom');
  await expect(
    resolveBranchSecurityBootstrapTables(
      runner(['branch'], false, true),
      names,
    ),
  ).rejects.toThrow('Protected Online Classroom');
  await expect(
    resolveBranchSecurityBootstrapTables(
      runner(['branch', 'livekit_webhook_event']),
      names,
    ),
  ).rejects.toThrow('Incomplete Online Classroom');
});
