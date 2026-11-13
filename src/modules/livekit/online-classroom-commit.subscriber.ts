import { Injectable } from '@nestjs/common';
import {
  DataSource,
  EntitySubscriberInterface,
  QueryRunner,
  TransactionStartEvent,
  TransactionCommitEvent,
  TransactionRollbackEvent,
} from 'typeorm';

type Action = () => Promise<unknown>;
const actions = new WeakMap<QueryRunner, Action[]>();
const savepoints = new WeakMap<QueryRunner, number[]>();
/** Side effects phải chờ outer commit của BranchTransactionService. */
export function afterOnlineCommit(runner: QueryRunner, action: Action) {
  if (!runner.isTransactionActive)
    throw new Error('Online side effect requires a transaction');
  const list = actions.get(runner) ?? [];
  list.push(action);
  actions.set(runner, list);
}
@Injectable()
export class OnlineClassroomCommitSubscriber implements EntitySubscriberInterface {
  constructor(db: DataSource) {
    db.subscribers.push(this);
  }
  afterTransactionStart({ queryRunner: q }: TransactionStartEvent) {
    const stack = savepoints.get(q) ?? [];
    stack.push((actions.get(q) ?? []).length);
    savepoints.set(q, stack);
  }
  async afterTransactionCommit({ queryRunner: q }: TransactionCommitEvent) {
    savepoints.get(q)?.pop();
    if (q.isTransactionActive) return;
    const list = actions.get(q) ?? [];
    actions.delete(q);
    savepoints.delete(q);
    // Chạy hết các action ngay cả khi xóa phòng thất bại (vẫn phát ended).
    const results = await Promise.allSettled(list.map((action) => action()));
    const failed = results.find((r) => r.status === 'rejected');
    if (failed?.status === 'rejected') throw failed.reason;
  }
  afterTransactionRollback({ queryRunner: q }: TransactionRollbackEvent) {
    const length = savepoints.get(q)?.pop() ?? 0;
    actions.get(q)?.splice(length);
    if (!q.isTransactionActive) {
      actions.delete(q);
      savepoints.delete(q);
    }
  }
}
