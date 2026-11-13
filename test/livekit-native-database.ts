import { Client } from 'pg';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import { tmpdir } from 'node:os';

// Credentials chỉ dành cho cluster ephemeral do test launcher tạo.
export const NATIVE_TEST_USER = 'livekit_test_admin';
export const NATIVE_TEST_PASSWORD = 'livekit-disposable-test-only';
export interface NativeTestTarget {
  host: '127.0.0.1';
  port: number;
  database: string;
  username: string;
  password: string;
  marker: string;
  dataDirectory: string;
}
export function parseNativeTestTarget(
  raw: string,
  marker?: string,
  optIn?: string,
  dataDirectory?: string,
): NativeTestTarget {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Native test URL không hợp lệ');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    url.hostname !== '127.0.0.1' ||
    url.search ||
    url.hash ||
    url.username !== NATIVE_TEST_USER ||
    url.password !== NATIVE_TEST_PASSWORD ||
    optIn !== 'yes' ||
    !marker ||
    !/^[a-f0-9]{32}$/.test(marker) ||
    url.pathname !== '/livekit_sprint1_test_' + marker ||
    !Number.isInteger(Number(url.port)) ||
    Number(url.port) < 1024 ||
    Number(url.port) > 65535 ||
    !dataDirectory ||
    !isAbsolute(dataDirectory)
  )
    throw new Error(
      'Từ chối native target: chỉ cluster test riêng, literal 127.0.0.1, synthetic user, marker và không connection overrides',
    );
  const directory = realpathSync(dataDirectory),
    temp = realpathSync(tmpdir());
  const local = relative(temp, directory);
  if (
    local.startsWith('..') ||
    isAbsolute(local) ||
    !local.startsWith('livekit-native-') ||
    !local.endsWith('/data') ||
    statSync(directory).uid !== process.getuid?.() ||
    readFileSync(
      join(directory, '.livekit-disposable-marker'),
      'utf8',
    ).trim() !== marker
  )
    throw new Error('Không chứng minh được cluster test do launcher sở hữu');
  const pid = readFileSync(join(directory, 'postmaster.pid'), 'utf8').split(
    '\n',
  );
  if (
    !/^\d+$/.test(pid[0]) ||
    realpathSync(pid[1]) !== directory ||
    Number(pid[3]) !== Number(url.port) ||
    !/^\d+\s*$/.test(readFileSync(join(directory, 'PG_VERSION'), 'utf8'))
  )
    throw new Error(
      'Marker/port/data directory của PostgreSQL test không khớp',
    );
  return {
    host: '127.0.0.1',
    port: Number(url.port),
    database: url.pathname.slice(1),
    username: NATIVE_TEST_USER,
    password: NATIVE_TEST_PASSWORD,
    marker,
    dataDirectory: directory,
  };
}
export interface ReadOnlyProbe {
  connect(): Promise<void>;
  query(sql: string): Promise<{ rows: Record<string, unknown>[] }>;
  peer(): { address?: string; port?: number };
  end(): Promise<void>;
}
function connection(target: NativeTestTarget): ReadOnlyProbe {
  const client = new Client({
    host: target.host,
    port: target.port,
    database: target.database,
    user: target.username,
    password: target.password,
    ssl: false,
    connectionTimeoutMillis: 2000,
    query_timeout: 3000,
    application_name: 'livekit-disposable-preflight',
    options: '-c default_transaction_read_only=on',
  });
  return {
    connect: async () => {
      await client.connect();
    },
    query: async (sql) => ({
      rows: (await client.query<Record<string, unknown>>(sql)).rows,
    }),
    peer: () => {
      const stream = (
        client as unknown as {
          connection: {
            stream: { remoteAddress?: string; remotePort?: number };
          };
        }
      ).connection.stream;
      return { address: stream.remoteAddress, port: stream.remotePort };
    },
    end: () => client.end(),
  };
}
/** Không initialize TypeORM/install extension/migration trước khi hàm này thành công. */
export async function preflightNativeDatabase(
  target: NativeTestTarget,
  factory: (v: NativeTestTarget) => ReadOnlyProbe = connection,
) {
  const client = factory(target);
  try {
    await client.connect();
    if (
      client.peer().address !== target.host ||
      client.peer().port !== target.port
    )
      throw new Error('Peer socket không đúng PostgreSQL test đã pin');
    await client.query('BEGIN READ ONLY');
    const { rows } =
      await client.query(`SELECT current_database() AS database, current_user AS actor,
      session_user AS session_actor, inet_server_addr()::text AS address, inet_server_port() AS port,
      current_setting('data_directory') AS data_directory, current_setting('transaction_read_only') AS read_only,
      pg_get_userbyid(d.datdba) AS owner, obj_description(d.oid,'pg_database') AS marker,
      EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public')
        OR EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public') AS has_objects
      FROM pg_database d WHERE d.datname=current_database()`);
    const row = rows[0];
    if (
      !row ||
      row.database !== target.database ||
      row.actor !== NATIVE_TEST_USER ||
      row.session_actor !== NATIVE_TEST_USER ||
      row.owner !== NATIVE_TEST_USER ||
      row.marker !== 'livekit-sprint1-disposable:' + target.marker ||
      row.address !== target.host ||
      Number(row.port) !== target.port ||
      row.data_directory !== target.dataDirectory ||
      row.read_only !== 'on' ||
      row.has_objects !== false
    )
      throw new Error(
        'Preflight từ chối: chưa chứng minh được database trống thuộc cluster test và marker đúng',
      );
    await client.query('ROLLBACK');
  } catch {
    throw new Error(
      'BLOCKED: native database không qua read-only preflight; không chạy DDL',
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}
export function nativeDataSourceOptions(target: NativeTestTarget) {
  // Không chuyển raw URL/options/DNS/env DB_* tới driver.
  return {
    host: target.host,
    port: target.port,
    username: target.username,
    password: target.password,
    database: target.database,
    ssl: false,
    installExtensions: false,
    connectTimeoutMS: 2000,
    extra: {
      max: 12,
      connectionTimeoutMillis: 2000,
      statement_timeout: 5000,
      lock_timeout: 1500,
    },
  };
}
