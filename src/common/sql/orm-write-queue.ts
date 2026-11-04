import type { QueryRunner } from 'typeorm';

// TypeORM broadcasts bulk-write subscribers concurrently on the same connection.
// Serialize validation queries and row locks before the actual mutation executes.
const pending = new WeakMap<QueryRunner, Promise<unknown>>();
export function validateOrmWrite<T>(
  runner: QueryRunner,
  work: () => Promise<T>,
): Promise<T> {
  const result = (pending.get(runner) ?? Promise.resolve()).then(work);
  pending.set(
    runner,
    result.then(
      () => undefined,
      () => undefined,
    ),
  );
  return result;
}
