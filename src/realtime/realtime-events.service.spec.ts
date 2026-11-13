import { DataSource } from 'typeorm';
import { BranchTransactionService } from '../common/branch-scope/branch-transaction.service';
import {
  CLASSROOM_CHANGES_CHANNEL,
  RealtimeEvents,
} from './realtime-events.service';

describe('Classroom notifications in branch workflows', () => {
  const branchId = '11111111-1111-4111-8111-111111111111';
  const change = {
    event: 'classroom:started' as const,
    scheduleId: '22222222-2222-4222-8222-222222222222',
  };

  function setup() {
    const runners: ReturnType<typeof createRunner>[] = [];
    function createRunner() {
      const runner = {
        isTransactionActive: false,
        connect: jest.fn().mockResolvedValue(undefined),
        release: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn(() => {
          runner.isTransactionActive = true;
          return Promise.resolve();
        }),
        commitTransaction: jest.fn(() => {
          runner.isTransactionActive = false;
          return Promise.resolve();
        }),
        rollbackTransaction: jest.fn(() => {
          runner.isTransactionActive = false;
          return Promise.resolve();
        }),
        query: jest.fn((sql: string) =>
          Promise.resolve(
            sql.includes(' AS ready')
              ? [{ ready: true }]
              : sql.includes('count(*)')
                ? [{ n: 1 }]
                : [],
          ),
        ),
      };
      return Object.assign(runner, { querySpy: runner.query });
    }
    // Dùng DataSource.query thật để bắt regression gọi query ngoài DB phase.
    const db = new DataSource({ type: 'postgres' });
    jest.spyOn(db, 'createQueryRunner').mockImplementation(() => {
      const runner = createRunner();
      runners.push(runner);
      return runner as never;
    });
    Object.defineProperty(db, 'entityMetadatas', {
      value: [{ tableName: 'schedule' }],
    });
    const transactions = new BranchTransactionService(db);
    transactions.onModuleInit();
    const events = new RealtimeEvents(db, transactions);
    return { db, transactions, events, runners };
  }

  it('publishes classroom:started after Join commits without opening another DB phase', async () => {
    const { db, transactions, events, runners } = setup();
    await transactions.workflow(branchId, async () => {
      await transactions.run(branchId, async () => {
        await db.query('SELECT join_phase');
      });
      expect(runners[0].commitTransaction).toHaveBeenCalledTimes(1);
      await events.publishClassroom(change);
      expect(() => db.createQueryRunner()).toThrow('DB phase');
    });
    expect(runners).toHaveLength(2);
    expect(runners[1].query).toHaveBeenCalledWith('SELECT pg_notify($1, $2)', [
      CLASSROOM_CHANGES_CHANNEL,
      JSON.stringify(change),
    ]);
    expect(runners[1].startTransaction).not.toHaveBeenCalled();
    expect(runners[1].release).toHaveBeenCalledTimes(1);
  });

  it('keeps notifications in the parent transaction and rolls back on failure', async () => {
    const { transactions, events, runners } = setup();
    await expect(
      transactions.run(branchId, async () => {
        await events.publishClassroom(change);
        throw new Error('mutation failed');
      }),
    ).rejects.toThrow('mutation failed');
    expect(runners).toHaveLength(1);
    expect(runners[0].querySpy).toHaveBeenCalledWith(
      'SELECT pg_notify($1, $2)',
      [CLASSROOM_CHANGES_CHANNEL, JSON.stringify(change)],
    );
    expect(runners[0].rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(runners[0].commitTransaction).not.toHaveBeenCalled();
    expect(runners[0].release).toHaveBeenCalledTimes(1);
  });
});
