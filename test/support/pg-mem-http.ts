import { DataType, IMemoryDb } from 'pg-mem';
import { DataSource } from 'typeorm';

/** pg-mem không có RLS/NOTIFY. Chỉ shim SQL cho HTTP unit fixtures;
 * bằng chứng RLS/rollback/notification nằm ở PGlite integration. */
export function installPgMemHttpFunctions(memory: IMemoryDb, db: DataSource) {
  // pg-mem không parse SAVEPOINT; backup chỉ mô phỏng fixture transaction.
  // Không được dùng helper này để kết luận về PostgreSQL concurrency/RLS.
  const snapshots: { name: string; backup: ReturnType<IMemoryDb['backup']> }[] =
    [];
  memory.public.interceptQueries((sql) => {
    const command = sql.trim().replace(/;$/, '');
    if (/^START TRANSACTION$/i.test(command)) {
      snapshots.push({ name: 'transaction', backup: memory.backup() });
      return [];
    }
    const save = /^SAVEPOINT (\w+)$/i.exec(command);
    if (save) {
      snapshots.push({ name: save[1], backup: memory.backup() });
      return [];
    }
    const rollback = /^ROLLBACK TO SAVEPOINT (\w+)$/i.exec(command);
    if (rollback) {
      const index = snapshots.findLastIndex((v) => v.name === rollback[1]);
      if (index < 0) throw new Error('Missing fixture savepoint');
      snapshots[index].backup.restore();
      snapshots.splice(index + 1);
      return [];
    }
    const release = /^RELEASE SAVEPOINT (\w+)$/i.exec(command);
    if (release) {
      const index = snapshots.findLastIndex((v) => v.name === release[1]);
      if (index < 0) throw new Error('Missing fixture savepoint');
      snapshots.splice(index);
      return [];
    }
    if (/^(COMMIT|ROLLBACK)$/i.test(command)) {
      const snapshot = snapshots.shift();
      if (/^ROLLBACK$/i.test(command)) snapshot?.backup.restore();
      snapshots.length = 0;
      return [];
    }
    return null;
  });
  const schema = memory.createSchema('branch_security');
  schema.registerFunction({
    name: 'ready',
    returns: DataType.bool,
    implementation: () => true,
  });
  schema.none('CREATE TABLE branch_security.protected_table (name text)');
  for (const table of new Set(db.entityMetadatas.map((m) => m.tableName))) {
    schema.none(
      `INSERT INTO branch_security.protected_table VALUES ('${table.replaceAll("'", "''")}')`,
    );
  }
  memory.public.registerFunction({
    name: 'set_config',
    args: [DataType.text, DataType.text, DataType.bool],
    returns: DataType.text,
    impure: true,
    implementation: (_key: string, value: string) => value,
  });
  memory.public.registerFunction({
    name: 'pg_notify',
    args: [DataType.text, DataType.text],
    returns: DataType.text,
    impure: true,
    implementation: () => '',
  });
}
