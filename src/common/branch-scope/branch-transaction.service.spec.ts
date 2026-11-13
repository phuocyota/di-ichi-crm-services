import { DataSource } from 'typeorm';
import { BranchTransactionService } from './branch-transaction.service';

describe('Branch-scoped request transactions', () => {
  const a = '11111111-1111-4111-8111-111111111111';
  const b = '22222222-2222-4222-8222-222222222222';
  function setup(ready = true) {
    const runners: ReturnType<typeof createRunner>[] = [];
    function createRunner() {
      const r = {
        isTransactionActive: false,
        connect: jest.fn(),
        release: jest.fn(),
        startTransaction: jest.fn(() => {
          r.isTransactionActive = true;
          return Promise.resolve();
        }),
        commitTransaction: jest.fn(() => {
          r.isTransactionActive = false;
          return Promise.resolve();
        }),
        rollbackTransaction: jest.fn(() => {
          r.isTransactionActive = false;
          return Promise.resolve();
        }),
        query: jest.fn((sql: string) =>
          Promise.resolve(
            sql.includes(' AS ready')
              ? [{ ready }]
              : sql.includes('count(*)')
                ? [{ n: 1 }]
                : [],
          ),
        ),
      };
      return Object.assign(r, { querySpy: r.query });
    }
    const db = {
      entityMetadatas: [{ tableName: 'student' }],
      createQueryRunner: jest.fn(() => {
        const r = createRunner();
        runners.push(r);
        return r;
      }),
    };
    const service = new BranchTransactionService(db as unknown as DataSource);
    service.onModuleInit();
    return { service, db, runners };
  }
  it('R5-MIN-02 notification after workflow commit bypasses readiness and releases native runner', async () => {
    const { service, runners } = setup(false);
    await service.workflow(a, () => service.notify('changes', '{}'));
    expect(runners).toHaveLength(1);
    expect(runners[0].querySpy).toHaveBeenCalledTimes(1);
    expect(runners[0].querySpy).toHaveBeenCalledWith(
      'SELECT pg_notify($1, $2)',
      ['changes', '{}'],
    );
    expect(runners[0].startTransaction).not.toHaveBeenCalled();
    expect(runners[0].release).toHaveBeenCalledTimes(1);
  });
  it('R5-MIN-02 uses the parent runner for NOTIFY and commits it together', async () => {
    const { service, runners } = setup();
    await service.run(a, () => service.notify('changes', '{}'));
    expect(runners).toHaveLength(1);
    expect(runners[0].querySpy).toHaveBeenCalledWith(
      'SELECT pg_notify($1, $2)',
      ['changes', '{}'],
    );
    expect(runners[0].commitTransaction).toHaveBeenCalledTimes(1);
  });
  it('routes repositories/raw SQL to one connection and prevents temporary runner release', async () => {
    const { service, db, runners } = setup();
    await service.run(a, async () => {
      const repo = db.createQueryRunner();
      await repo.query('SELECT repository');
      await repo.release();
      const raw = db.createQueryRunner();
      await raw.query('SELECT raw');
      expect(runners).toHaveLength(1);
      expect(runners[0].release).not.toHaveBeenCalled();
    });
    expect(runners[0].querySpy).toHaveBeenCalledWith(
      "SELECT set_config('crm.branch_id',$1,true)",
      [a],
    );
    expect(runners[0].commitTransaction).toHaveBeenCalledTimes(1);
    expect(runners[0].release).toHaveBeenCalledTimes(1);
    db.createQueryRunner();
    expect(runners).toHaveLength(2);
  });
  it('keeps parallel request contexts isolated', async () => {
    const { service, db, runners } = setup();
    await Promise.all([
      service.run(a, async () => {
        await new Promise((r) => setTimeout(r, 8));
        await db.createQueryRunner().query('request-a');
      }),
      service.run(b, async () => {
        await db.createQueryRunner().query('request-b');
      }),
    ]);
    expect(runners).toHaveLength(2);
    expect(runners[0].querySpy).toHaveBeenCalledWith('request-a');
    expect(runners[0].querySpy).not.toHaveBeenCalledWith('request-b');
    expect(runners[1].querySpy).toHaveBeenCalledWith('request-b');
  });
  it('rolls back mutations atomically and releases the connection on failure', async () => {
    const { service, runners } = setup();
    await expect(
      service.run(a, () => Promise.reject(new Error('mutation failed'))),
    ).rejects.toThrow('mutation failed');
    expect(runners[0].rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(runners[0].commitTransaction).not.toHaveBeenCalled();
    expect(runners[0].release).toHaveBeenCalledTimes(1);
  });
  it('fails closed for unsafe/missing DB policies before executing the handler', async () => {
    const { service, runners } = setup(false);
    const handler = jest.fn();
    await expect(service.run(a, handler)).rejects.toMatchObject({
      status: 403,
    });
    expect(handler).not.toHaveBeenCalled();
    expect(runners[0].rollbackTransaction).toHaveBeenCalled();
  });
  it('rejects missing branch IDs and nested cross-branch transactions', async () => {
    const { service } = setup();
    await expect(service.run('', async () => {})).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      service.run(a, () => service.run(b, async () => {})),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('rejects workflow queries outside scoped phases before obtaining a runner', async () => {
    const { service, db, runners } = setup();
    await service.workflow(a, async () => {
      expect(() => db.createQueryRunner()).toThrow('DB phase');
      expect(runners).toHaveLength(0);
      await service.run(a, async () => {
        await db.createQueryRunner().query('scoped');
      });
      expect(() => db.createQueryRunner()).toThrow('DB phase');
    });
    expect(runners[0].release).toHaveBeenCalled();
  });
});
