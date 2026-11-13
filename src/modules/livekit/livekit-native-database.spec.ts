import {
  mkdtempSync,
  mkdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  nativeDataSourceOptions,
  NATIVE_TEST_PASSWORD,
  parseNativeTestTarget,
  preflightNativeDatabase,
  ReadOnlyProbe,
} from '../../../test/livekit-native-database';

describe('Native PostgreSQL safety preflight', () => {
  const marker = 'a'.repeat(32),
    port = 55432;
  let root: string, directory: string;
  const uri = () =>
    `postgresql://livekit_test_admin:${NATIVE_TEST_PASSWORD}@127.0.0.1:${port}/livekit_sprint1_test_${marker}`;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'livekit-native-'));
    directory = realpathSync(root) + '/data';
    mkdirSync(directory);
    writeFileSync(join(directory, '.livekit-disposable-marker'), marker);
    writeFileSync(join(directory, 'PG_VERSION'), '17\n');
    writeFileSync(
      join(directory, 'postmaster.pid'),
      `${process.pid}\n${directory}\n0\n${port}\n`,
    );
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));
  it.each([
    '?host=example.invalid',
    '?port=5432',
    '?options=-c%20role=postgres',
    '?sslmode=require',
    '#fragment',
  ])('rejects URL override %s before connect', (suffix) => {
    expect(() =>
      parseNativeTestTarget(uri() + suffix, marker, 'yes', directory),
    ).toThrow();
  });
  it.each(['localhost', 'example.invalid', '192.168.1.20', '[::1]'])(
    'rejects DNS/unknown target %s',
    (host) => {
      expect(() =>
        parseNativeTestTarget(
          uri().replace('127.0.0.1', host),
          marker,
          'yes',
          directory,
        ),
      ).toThrow();
    },
  );
  it('requires dedicated credentials, nonce, opt-in and owned cluster marker', () => {
    for (const value of [
      uri().replace('livekit_test_admin:', 'postgres:'),
      uri().replace(NATIVE_TEST_PASSWORD, 'unknown'),
    ])
      expect(() =>
        parseNativeTestTarget(value, marker, 'yes', directory),
      ).toThrow();
    expect(() =>
      parseNativeTestTarget(uri(), 'b'.repeat(32), 'yes', directory),
    ).toThrow();
    expect(() =>
      parseNativeTestTarget(uri(), marker, undefined, directory),
    ).toThrow();
    writeFileSync(join(directory, '.livekit-disposable-marker'), 'wrong');
    expect(() =>
      parseNativeTestTarget(uri(), marker, 'yes', directory),
    ).toThrow();
  });
  it('rejects a different actual socket peer before running even a preflight SQL query', async () => {
    const target = parseNativeTestTarget(uri(), marker, 'yes', directory);
    const query = jest.fn().mockResolvedValue({ rows: [] });
    const end = jest.fn().mockResolvedValue(undefined);
    await expect(
      preflightNativeDatabase(target, () => ({
        connect: async () => {},
        query,
        end,
        peer: () => ({ address: '10.0.0.1', port }),
      })),
    ).rejects.toThrow('không chạy DDL');
    expect(query).not.toHaveBeenCalled();
    expect(end).toHaveBeenCalled();
  });
  it('does only read-only preflight queries; rejects mismatched server/database before DDL', async () => {
    const target = parseNativeTestTarget(uri(), marker, 'yes', directory);
    const commands: string[] = [];
    const row = {
      database: target.database,
      actor: 'livekit_test_admin',
      session_actor: 'livekit_test_admin',
      address: '127.0.0.1',
      port,
      data_directory: directory,
      read_only: 'on',
      owner: 'livekit_test_admin',
      marker: 'livekit-sprint1-disposable:' + marker,
      has_objects: false,
    };
    const end = jest.fn().mockResolvedValue(undefined);
    const factory = (): ReadOnlyProbe => ({
      connect: async () => {},
      peer: () => ({ address: '127.0.0.1', port }),
      query: (sql) => {
        commands.push(sql);
        return Promise.resolve({ rows: [row] });
      },
      end,
    });
    await preflightNativeDatabase(target, factory);
    expect(
      commands.every((sql) => /^(BEGIN READ ONLY|SELECT|ROLLBACK)/.test(sql)),
    ).toBe(true);
    expect(end).toHaveBeenCalled();
    const originalRow = { ...row };
    for (const changes of [
      { address: '10.0.0.5' },
      { database: 'production' },
      { has_objects: true },
      { marker: 'unknown' },
      { data_directory: '/unknown' },
      { read_only: 'off' },
    ]) {
      Object.assign(row, originalRow, changes);
      await expect(preflightNativeDatabase(target, factory)).rejects.toThrow(
        'không chạy DDL',
      );
    }
    expect(nativeDataSourceOptions(target)).not.toHaveProperty('url');
    expect(nativeDataSourceOptions(target).installExtensions).toBe(false);
  });
});
