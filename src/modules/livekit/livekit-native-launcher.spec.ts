import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

describe('R2-MIN-02 native launcher teardown (stub binaries, NOT native DB evidence)', () => {
  it.each(['failure', 'deadline'])(
    'stops and removes only its owned cluster after %s',
    (mode) => {
      const root = realpathSync(
        mkdtempSync(join(tmpdir(), 'livekit-launcher-unit-')),
      );
      const bin = join(root, 'bin');
      mkdirSync(bin);
      const trace = join(root, 'trace');
      function binary(name: string, body: string) {
        writeFileSync(join(bin, name), '#!/bin/bash\nset -eu\n' + body, {
          mode: 0o700,
        });
      }
      binary(
        'initdb',
        'while [[ $# -gt 0 ]]; do if [[ "$1" == -D ]]; then mkdir -p "$2"; break; fi; shift; done\n',
      );
      binary('psql', 'exit 0\n');
      binary(
        'pg_ctl',
        'echo "$*" >> "$TRACE"\nif [[ "$*" == *start* ]]; then touch "$2/postmaster.pid"; fi\n',
      );
      binary(
        'node',
        'if [[ "${1:-}" == -e ]]; then\n if [[ "$2" == *randomUUID* ]]; then echo aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa; else echo 55432; fi\nelse\n exec "$REAL_NODE" -r "$PRELOAD"\nfi\n',
      );
      const preload = join(root, 'preload.cjs');
      writeFileSync(
        preload,
        `const {appendFileSync}=require('node:fs');
require('node:child_process').spawnSync = (_cmd,_args,opts) => {
  appendFileSync(process.env.TRACE, JSON.stringify({timeout:opts.timeout,killSignal:opts.killSignal})+'\\n');
  return process.env.PROBE_MODE==='deadline' ? {error:new Error('ETIMEDOUT')} : {status:7};
};`,
      );
      try {
        const result = spawnSync(
          'bash',
          [resolve('test/run-livekit-native.sh')],
          {
            env: {
              ...process.env,
              PATH: bin + ':' + process.env.PATH,
              TMPDIR: root,
              TRACE: trace,
              REAL_NODE: process.execPath,
              PRELOAD: preload,
              PROBE_MODE: mode,
            },
            timeout: 10000,
            encoding: 'utf8',
          },
        );
        expect(result.error).toBeUndefined();
        expect(result.status).toBe(mode === 'failure' ? 7 : 1);
        const log = readFileSync(trace, 'utf8');
        expect(log).toContain('"timeout":180000,"killSignal":"SIGKILL"');
        expect(log).toContain('-m immediate -w stop');
        const cluster = /-D (\S+) -l/.exec(log)![1];
        expect(cluster.startsWith(root + '/livekit-native-')).toBe(true);
        expect(existsSync(cluster)).toBe(false);
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    },
  );
});
