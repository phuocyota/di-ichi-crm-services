import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
it('runs Sprint 1 HTTP, authorization, lifecycle, token, ban and rollback tests on isolated PGlite (not native concurrency proof)', async () => {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      '--test',
      '--test-reporter=tap',
      '-r',
      'ts-node/register',
      '-r',
      'tsconfig-paths/register',
      'test/livekit-sprint1.integration.ts',
    ],
    {
      cwd: process.cwd(),
      timeout: 120000,
      maxBuffer: 4 * 1024 * 1024,
      env: {
        ...process.env,
        LIVEKIT_TEST_POSTGRES_URL: '',
        LIVEKIT_TEST_POSTGRES_DISPOSABLE: '',
        LIVEKIT_TEST_POSTGRES_MARKER: '',
        LIVEKIT_TEST_POSTGRES_DATA_DIR: '',
      },
    },
  );
  expect(stdout).toContain('# fail 0');
  expect(Number(/# pass (\d+)/.exec(stdout)?.[1])).toBeGreaterThanOrEqual(30);
}, 130000);
