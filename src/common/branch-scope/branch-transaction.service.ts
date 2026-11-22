import { ForbiddenException, Injectable, OnModuleInit } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { AsyncLocalStorage } from 'node:async_hooks';
import { BaseService } from 'src/common/sql/base.service';
import { DataSource, QueryRunner } from 'typeorm';

@Injectable()
export class BranchTransactionService
  extends BaseService
  implements OnModuleInit
{
  private readonly current = new AsyncLocalStorage<{
    branchId: string;
    runner?: QueryRunner;
    /** Vai trò toàn cục `BranchScopeInterceptor` đã xác minh (ngoài RLS) cho request này. */
    grants?: ReadonlySet<string>;
  }>();
  private initialized = false;
  private native!: DataSource['createQueryRunner'];

  constructor(private readonly db: DataSource) {
    super();
  }

  get branchId(): string | undefined {
    return this.current.getStore()?.branchId;
  }

  get hasActiveTransaction(): boolean {
    return this.current.getStore()?.runner?.isTransactionActive === true;
  }

  onModuleInit() {
    if (this.initialized) return;
    this.initialized = true;
    this.native = this.db.createQueryRunner.bind(
      this.db,
    ) as DataSource['createQueryRunner'];
    this.db.createQueryRunner = (mode) => {
      const context = this.current.getStore();
      if (context && !context.runner)
        throw new Error('Truy vấn workflow phải nằm trong DB phase');
      if (!context?.runner) return this.native(mode);
      // Repositories may release their temporary runner. The request transaction
      // owns the connection; nested manager.transaction uses its savepoints.
      return new Proxy(context.runner, {
        get: (target, key) => {
          if (key === 'release') return async () => {};
          const value: unknown = Reflect.get(target, key);
          return typeof value === 'function'
            ? (...args: unknown[]): unknown =>
                Reflect.apply(value, target, args) as unknown
            : value;
        },
      });
    };
  }

  /** Request hiện tại có vai trò toàn cục `role` đã được interceptor xác minh trước khi mở transaction. */
  hasGrant(role: string): boolean {
    return this.current.getStore()?.grants?.has(role) === true;
  }

  /** Workflow nhiều phase: giữ branch từ JWT, mỗi phase DB tự commit. */
  async workflow<T>(branchId: string, work: () => Promise<T>): Promise<T> {
    if (!isUUID(branchId))
      throw new ForbiddenException('Chi nhánh không hợp lệ');
    const parent = this.current.getStore();
    if (parent?.runner)
      throw new Error('Workflow không được chạy trong transaction đang mở');
    if (parent && parent.branchId !== branchId)
      throw new ForbiddenException('Không được đổi chi nhánh trong workflow');
    return this.current.run({ branchId }, work);
  }

  /** NOTIFY không đọc dữ liệu: dùng transaction cha hoặc runner native autocommit.
   * Không mở DB phase/readiness sau khi workflow đã commit. */
  async notify(channel: string, payload: string): Promise<void> {
    if (this.hasActiveTransaction) {
      await this.current
        .getStore()!
        .runner!.query('SELECT pg_notify($1, $2)', [channel, payload]);
      return;
    }
    const runner = this.native('master');
    try {
      await runner.connect();
      await runner.query('SELECT pg_notify($1, $2)', [channel, payload]);
    } finally {
      await runner.release();
    }
  }

  async run<T>(
    branchId: string,
    work: () => Promise<T>,
    grants?: ReadonlySet<string>,
  ): Promise<T> {
    if (!isUUID(branchId))
      throw new ForbiddenException('Admin chưa được gắn chi nhánh hợp lệ');
    const parent = this.current.getStore();
    if (parent) {
      if (parent.branchId !== branchId)
        throw new ForbiddenException(
          'Không được đổi chi nhánh trong giao dịch',
        );
      if (parent.runner) return work();
    }
    const runner = this.native('master');
    await runner.connect();
    try {
      await runner.startTransaction();
      let ready: boolean;
      try {
        const rows = (await runner.query(
          'SELECT branch_security.ready() AS ready',
        )) as { ready: boolean }[];
        ready = rows[0]?.ready === true;
        const names = this.db.entityMetadatas.map((m) => m.tableName);
        const covered = (await runner.query(
          'SELECT count(*)::int AS n FROM branch_security.protected_table WHERE name=ANY($1::text[])',
          [names],
        )) as { n: number }[];
        ready = ready && covered[0]?.n === new Set(names).size;
      } catch {
        throw new ForbiddenException(
          'Cần triển khai migration phân quyền chi nhánh trước khi sử dụng tài khoản admin',
        );
      }
      if (!ready)
        throw new ForbiddenException(
          'Phân quyền DB chưa sẵn sàng hoặc DB role đang bỏ qua Row-Level Security',
        );
      await runner.query("SELECT set_config('crm.branch_id',$1,true)", [
        branchId,
      ]);
      const query = runner.query.bind(runner) as QueryRunner['query'];
      let pending = Promise.resolve();
      runner.query = ((...args: unknown[]) => {
        const result: Promise<unknown> = pending.then(
          () => Reflect.apply(query, runner, args) as Promise<unknown>,
        );
        pending = result.then(
          () => undefined,
          () => undefined,
        );
        return result;
      }) as QueryRunner['query'];
      const result = await this.current.run({ branchId, runner, grants }, work);
      await runner.commitTransaction();
      if (runner.isTransactionActive)
        throw new Error('Nested transaction was not closed');
      return result;
    } catch (error) {
      while (runner.isTransactionActive) await runner.rollbackTransaction();
      throw error;
    } finally {
      await runner.release();
    }
  }
}
