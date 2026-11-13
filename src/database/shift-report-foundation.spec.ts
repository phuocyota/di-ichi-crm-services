import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

it('verifies Shift Report foundation against isolated PostgreSQL/WASM', async () => {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      '--test',
      '--test-reporter=tap',
      '-r',
      'ts-node/register',
      '-r',
      'tsconfig-paths/register',
      'test/shift-report-foundation.integration.ts',
    ],
    { cwd: process.cwd(), timeout: 120_000, maxBuffer: 4 * 1024 * 1024 },
  );
  expect(stdout).toContain('# fail 0');
  expect(Number(/# tests (\d+)/.exec(stdout)?.[1])).toBeGreaterThanOrEqual(13);
}, 130_000);
