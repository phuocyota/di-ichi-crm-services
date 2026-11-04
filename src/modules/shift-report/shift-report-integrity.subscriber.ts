import { validateOrmWrite } from 'src/common/sql/orm-write-queue';
import { ConflictException, Injectable } from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import { DataSource } from 'typeorm';
import type {
  EntityManager,
  EntityMetadata,
  EntitySubscriberInterface,
  InsertEvent,
  UpdateEvent,
  RemoveEvent,
  QueryRunner,
  TransactionStartEvent,
  TransactionCommitEvent,
  TransactionRollbackEvent,
} from 'typeorm';

type Row = Record<string, unknown>;
const TABLES = new Set([
  'shift_report_template',
  'shift_report',
  'shift_report_revision',
]);
const same = (a: unknown, b: unknown) =>
  isDeepStrictEqual(a ?? null, b ?? null);
function fail(message: string): never {
  throw new ConflictException(message);
}
function asId(value: unknown): string {
  if (typeof value !== 'string') return fail('Invalid shift report reference');
  return value;
}
const reviewFields = new Set([
  'reviewStatus',
  'reviewRequestId',
  'reviewerUserId',
  'reviewedAt',
  'reviewComment',
  'reviewAssessment',
  'reviewerSnapshot',
  'reviewedFromVersion',
  'reviewFingerprint',
  'updatedAt',
  'updatedBy',
]);

/** Former integrity triggers, deferred until the outer application transaction commits. */
@Injectable()
export class ShiftReportIntegritySubscriber implements EntitySubscriberInterface<Row> {
  private readonly dirty = new WeakMap<QueryRunner, Set<string>>();
  private readonly depths = new WeakMap<QueryRunner, number>();
  constructor(db: DataSource) {
    db.subscribers.push(this);
  }
  beforeInsert(event: InsertEvent<Row>) {
    return validateOrmWrite(event.queryRunner, () =>
      this.validateInsert(event),
    );
  }
  beforeUpdate(event: UpdateEvent<Row>) {
    return validateOrmWrite(event.queryRunner, () =>
      this.validateUpdate(event),
    );
  }
  beforeRemove(event: RemoveEvent<Row>) {
    return validateOrmWrite(event.queryRunner, () =>
      this.validateRemove(event),
    );
  }
  private assertTransaction(runner: QueryRunner) {
    if (!runner.isTransactionActive)
      fail('Shift report writes require an application transaction');
  }
  private async lock(
    manager: EntityManager,
    table: string,
    id: unknown,
  ): Promise<Row> {
    if (typeof id !== 'string')
      return fail('Load the shift report entity before writing');
    const record = await manager
      .getRepository<Row>(table)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    return record ?? fail('Shift report record does not exist');
  }
  private frozen(
    metadata: EntityMetadata,
    next: Row,
    old: Row,
    allowed: Set<string>,
  ) {
    for (const column of metadata.columns) {
      if (
        !allowed.has(column.propertyName) &&
        !same(column.getEntityValue(next), column.getEntityValue(old))
      )
        fail('Published content and report history are immutable');
    }
  }
  private async validateInsert(event: InsertEvent<Row>) {
    const { metadata, entity: row, manager, queryRunner } = event;
    if (!TABLES.has(metadata.tableName)) return;
    this.assertTransaction(queryRunner);
    if (metadata.tableName === 'shift_report_template') return;
    if (metadata.tableName === 'shift_report') {
      row.status ??= 'draft';
      row.submissionNo ??= 0;
      row.version ??= 1;
      if (row.status !== 'draft' || row.submissionNo !== 0 || row.version !== 1)
        fail('A report must start as a draft');
      const owner = await manager
        .getRepository<Row>('user')
        .findOneBy({ id: asId(row.ownerUserId) });
      const template = await manager
        .getRepository<Row>('shift_report_template')
        .findOne({
          where: { id: asId(row.templateId) },
          lock: { mode: 'pessimistic_read' },
        });
      if (
        !owner ||
        owner.staffId !== row.ownerStaffId ||
        template?.departmentId !== row.departmentId ||
        template?.status !== 'published'
      )
        fail('Invalid report owner or published template');
    } else {
      row.reviewStatus ??= 'pending';
      const parent = await this.lock(manager, 'shift_report', row.reportId);
      row.scopeBranchId ??= parent.scopeBranchId;
      if (
        parent.scopeBranchId !== row.scopeBranchId ||
        !['draft', 'changes_requested'].includes(String(parent.status)) ||
        row.reviewStatus !== 'pending' ||
        row.revisionNo !== Number(parent.submissionNo) + 1 ||
        row.submittedFromVersion !== parent.version ||
        row.submittedByUserId !== parent.ownerUserId
      )
        fail('Invalid report submission revision');
    }
  }
  private async validateUpdate(event: UpdateEvent<Row>) {
    const { metadata, entity: row, manager, queryRunner } = event;
    if (!TABLES.has(metadata.tableName)) return;
    this.assertTransaction(queryRunner);
    if (!row || !event.databaseEntity)
      fail(
        'Load and save shift report records; partial update is not supported',
      );
    const parentRow =
      metadata.tableName === 'shift_report_revision'
        ? await this.lock(manager, 'shift_report', row.reportId)
        : undefined;
    const old = await this.lock(manager, metadata.tableName, row.id);
    if (metadata.tableName === 'shift_report_template') {
      for (const key of [
        'id',
        'scopeBranchId',
        'departmentId',
        'code',
        'version',
        'createdAt',
        'createdBy',
      ])
        if (!same(row[key], old[key]))
          fail('Report template identity is immutable');
      if (row.lockVersion !== Number(old.lockVersion) + 1)
        fail('Template lockVersion must advance once');
      if (old.status !== 'draft') {
        if (old.status !== 'published' || row.status !== 'retired')
          fail('Published templates can only be retired');
        this.frozen(
          metadata,
          row,
          old,
          new Set(['status', 'lockVersion', 'updatedAt', 'updatedBy']),
        );
      } else if (!['draft', 'published'].includes(String(row.status)))
        fail('Invalid report template transition');
    } else if (metadata.tableName === 'shift_report') {
      if (old.status === 'approved' || row.version !== Number(old.version) + 1)
        fail('Approved reports are immutable; version must advance once');
      for (const key of [
        'id',
        'scopeBranchId',
        'ownerStaffId',
        'ownerUserId',
        'departmentId',
        'templateId',
        'createdAt',
        'createdBy',
      ])
        if (!same(row[key], old[key])) fail('Report identity is immutable');
      if (Number(old.submissionNo) > 0)
        for (const key of [
          'workDate',
          'shiftCode',
          'timezone',
          'periodStartAt',
          'periodEndAt',
          'contextSnapshot',
        ])
          if (!same(row[key], old[key]))
            fail('Submitted report dimensions are immutable');
      if (
        row.status === 'submitted' &&
        ['draft', 'changes_requested'].includes(String(old.status))
      ) {
        if (row.submissionNo !== Number(old.submissionNo) + 1)
          fail('Invalid report submission counter');
      } else if (
        (old.status === 'submitted' &&
          ['approved', 'changes_requested'].includes(String(row.status))) ||
        (['draft', 'changes_requested'].includes(String(old.status)) &&
          row.status === old.status)
      ) {
        if (
          row.submissionNo !== old.submissionNo ||
          !same(row.lastSubmittedAt, old.lastSubmittedAt)
        )
          fail('Invalid report submission counter');
      } else fail('Invalid report transition');
      if (
        old.status === 'submitted' &&
        !same(row.draftPayload, old.draftPayload)
      )
        fail('Pending report content cannot be edited');
    } else {
      const parent = parentRow!;
      this.frozen(metadata, row, old, reviewFields);
      if (
        parent.scopeBranchId !== row.scopeBranchId ||
        old.reviewStatus !== 'pending' ||
        !['approved', 'changes_requested'].includes(String(row.reviewStatus)) ||
        parent.status !== 'submitted' ||
        parent.submissionNo !== row.revisionNo ||
        row.reviewedFromVersion !== parent.version
      )
        fail('Invalid report review transition');
      const reviewer = await manager
        .getRepository<Row>('user')
        .findOneBy({ id: asId(row.reviewerUserId) });
      if (
        !reviewer ||
        row.reviewerUserId === parent.ownerUserId ||
        reviewer.staffId === parent.ownerStaffId
      )
        fail('Report authors cannot review their own report');
    }
  }
  private async validateRemove(event: RemoveEvent<Row>) {
    if (!TABLES.has(event.metadata.tableName)) return;
    this.assertTransaction(event.queryRunner);
    if (!event.databaseEntity)
      fail(
        'Load and remove shift report records; bulk delete is not supported',
      );
    const old = await this.lock(
      event.manager,
      event.metadata.tableName,
      event.databaseEntity.id,
    );
    if (
      event.metadata.tableName === 'shift_report_revision' ||
      (event.metadata.tableName === 'shift_report_template' &&
        old.status !== 'draft') ||
      (event.metadata.tableName === 'shift_report' &&
        Number(old.submissionNo) > 0)
    )
      fail('Published templates and submission history cannot be deleted');
  }
  private mark(event: {
    metadata: EntityMetadata;
    entity?: Row;
    queryRunner: QueryRunner;
  }) {
    if (
      !event.entity ||
      !['shift_report', 'shift_report_revision'].includes(
        event.metadata.tableName,
      )
    )
      return;
    const id =
      event.metadata.tableName === 'shift_report'
        ? event.entity.id
        : event.entity.reportId;
    if (typeof id !== 'string') return;
    const ids = this.dirty.get(event.queryRunner) ?? new Set<string>();
    ids.add(id);
    this.dirty.set(event.queryRunner, ids);
  }
  afterInsert(event: InsertEvent<Row>) {
    this.mark(event);
  }
  afterUpdate(event: UpdateEvent<Row>) {
    this.mark(event);
  }
  afterTransactionStart(event: TransactionStartEvent) {
    this.depths.set(
      event.queryRunner,
      (this.depths.get(event.queryRunner) ?? 0) + 1,
    );
  }
  async beforeTransactionCommit(event: TransactionCommitEvent) {
    if ((this.depths.get(event.queryRunner) ?? 1) > 1) return;
    for (const id of this.dirty.get(event.queryRunner) ?? [])
      await this.assertConsistency(event.manager, id);
  }
  private finish(runner: QueryRunner) {
    const depth = (this.depths.get(runner) ?? 1) - 1;
    if (depth > 0) this.depths.set(runner, depth);
    else {
      this.depths.delete(runner);
      this.dirty.delete(runner);
    }
  }
  afterTransactionCommit(event: TransactionCommitEvent) {
    this.finish(event.queryRunner);
  }
  afterTransactionRollback(event: TransactionRollbackEvent) {
    this.finish(event.queryRunner);
  }
  async assertConsistency(manager: EntityManager, id: string) {
    const parent = await manager
      .getRepository<Row>('shift_report')
      .findOneBy({ id });
    if (!parent) return;
    const latest = await manager
      .getRepository<Row>('shift_report_revision')
      .findOne({ where: { reportId: id }, order: { revisionNo: 'DESC' } });
    if (parent.submissionNo === 0) {
      if (latest) fail('Draft report has an uncommitted submission');
      return;
    }
    if (
      !latest ||
      latest.revisionNo !== parent.submissionNo ||
      !same(latest.submittedAt, parent.lastSubmittedAt) ||
      (parent.status === 'submitted' && latest.reviewStatus !== 'pending') ||
      (['approved', 'changes_requested'].includes(String(parent.status)) &&
        latest.reviewStatus !== parent.status)
    )
      fail('Report header and current revision must commit together');
  }
}
