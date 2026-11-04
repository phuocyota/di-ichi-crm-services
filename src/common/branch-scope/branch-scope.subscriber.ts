import { validateOrmWrite } from '../sql/orm-write-queue';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type {
  EntitySubscriberInterface,
  InsertEvent,
  RemoveEvent,
  UpdateEvent,
} from 'typeorm';
import { BranchWriteGuard } from './branch-write-guard.service';

type Row = Record<string, unknown>;
/** Applies to save(), insert(), bulk writes and ordinary query-builder updates. */
@Injectable()
export class BranchScopeSubscriber implements EntitySubscriberInterface<Row> {
  constructor(
    db: DataSource,
    private readonly guard: BranchWriteGuard,
  ) {
    db.subscribers.push(this);
  }
  beforeInsert(event: InsertEvent<Row>): Promise<void> {
    return validateOrmWrite(event.queryRunner, () =>
      this.guard.validate(event.manager, event.metadata, event.entity),
    );
  }
  beforeUpdate(event: UpdateEvent<Row>): Promise<void> | void {
    if (event.entity)
      return validateOrmWrite(event.queryRunner, () =>
        this.guard.validate(
          event.manager,
          event.metadata,
          event.entity!,
          true,
          event.databaseEntity,
        ),
      );
  }
  beforeRemove(event: RemoveEvent<Row>): Promise<void> {
    return validateOrmWrite(event.queryRunner, () =>
      this.guard.validateDelete(
        event.manager,
        event.metadata,
        event.databaseEntity,
      ),
    );
  }
}
