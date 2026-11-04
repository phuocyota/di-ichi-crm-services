import { validateOrmWrite } from 'src/common/sql/orm-write-queue';
import { ForbiddenException, Injectable, Module } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type {
  EntityManager,
  EntitySubscriberInterface,
  InsertEvent,
  UpdateEvent,
} from 'typeorm';

type Row = Record<string, unknown>;
@Injectable()
export class PortalReferenceSubscriber implements EntitySubscriberInterface<Row> {
  constructor(db: DataSource) {
    db.subscribers.push(this);
  }
  private async exists(manager: EntityManager, tables: string[], id: unknown) {
    if (typeof id !== 'string')
      throw new ForbiddenException('Invalid portal reference');
    for (const table of tables) {
      if (
        await manager
          .getRepository(table)
          .findOne({ where: { id }, lock: { mode: 'pessimistic_read' } })
      )
        return;
    }
    throw new ForbiddenException(
      'Reference is outside branch or does not exist',
    );
  }
  private async validate(manager: EntityManager, table: string, row?: Row) {
    if (!row || !['portal_record', 'crm_workspace_record'].includes(table))
      return;
    const [context] = await manager.query<{ branch: string | null }[]>(
      "SELECT NULLIF(current_setting('crm.branch_id',true),'') AS branch",
    );
    if (!context?.branch) return;
    if (table === 'portal_record') {
      if (row.ownerId != null)
        await this.exists(manager, ['student', 'staff', 'user'], row.ownerId);
      if (row.parentId != null) {
        // Partial updates changing parent must include kind so it cannot be resolved against the wrong table.
        if (typeof row.kind !== 'string')
          throw new ForbiddenException(
            'Load and save the portal record before changing its parent',
          );
        await this.exists(
          manager,
          [
            ['attendance', 'report'].includes(row.kind)
              ? 'schedule'
              : row.kind === 'submission-files'
                ? 'homework_submission'
                : 'portal_record',
          ],
          row.parentId,
        );
      }
    }
    const files =
      row.content && typeof row.content === 'object'
        ? (row.content as Row).fileIds
        : undefined;
    if (files != null) {
      if (!Array.isArray(files))
        throw new ForbiddenException('Invalid file references');
      for (const id of files as unknown[])
        await this.exists(manager, ['file_object'], id);
    }
  }
  beforeInsert(e: InsertEvent<Row>) {
    return validateOrmWrite(e.queryRunner, () =>
      this.validate(e.manager, e.metadata.tableName, e.entity),
    );
  }
  beforeUpdate(e: UpdateEvent<Row>) {
    return validateOrmWrite(e.queryRunner, () =>
      this.validate(e.manager, e.metadata.tableName, e.entity),
    );
  }
}

@Module({ providers: [PortalReferenceSubscriber] })
export class PortalReferenceModule {}
