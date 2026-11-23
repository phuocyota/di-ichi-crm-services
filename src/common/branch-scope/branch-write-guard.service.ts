import { ForbiddenException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { BaseService } from 'src/common/sql/base.service';
import type { EntityManager, EntityMetadata } from 'typeorm';
import { BranchTransactionService } from './branch-transaction.service';
import { GLOBAL_CATALOG_TABLES } from 'src/database/branch-security-table';

type Row = Record<string, unknown>;
interface ReferenceRule {
  source_column: string;
  target_table: string;
  target_column: string;
  json_key: string;
  mode: 'hint' | 'enforce';
}
const ident = (name: string) => '"' + name.replaceAll('"', '""') + '"';
const staffType = (value: unknown) =>
  typeof value === 'string'
    ? value
        .trim()
        .toUpperCase()
        .replace(/[\s-]+/g, '_')
    : '';

/** Application equivalent of the former branch_scope_write trigger. */
@Injectable()
export class BranchWriteGuard extends BaseService {
  constructor(private readonly transactions: BranchTransactionService) {
    super();
  }

  private async currentBranch(manager: EntityManager): Promise<string | null> {
    if (this.transactions.branchId) return this.transactions.branchId;
    const [context] = await manager.query<{ branch: string | null }[]>(
      "SELECT NULLIF(current_setting('crm.branch_id',true),'')::uuid AS branch",
    );
    return context?.branch ?? null;
  }
  async validateDelete(
    manager: EntityManager,
    metadata: EntityMetadata,
    previous?: Row,
  ): Promise<void> {
    if (!metadata.findColumnWithPropertyName('scopeBranchId')) return;
    const tenant = await this.currentBranch(manager);
    if (
      tenant &&
      (metadata.tableName === 'permission' ||
        (previous && previous.scopeBranchId !== tenant))
    )
      throw new ForbiddenException('Shared configuration is read-only');
    // Bulk delete events have no row/criteria; RLS still permits only owned rows.
  }

  async validate(
    manager: EntityManager,
    metadata: EntityMetadata,
    data: Row,
    update = false,
    previous?: Row,
  ): Promise<void> {
    if (!metadata.findColumnWithPropertyName('scopeBranchId')) return;
    const table = metadata.tableName;
    if (!update && data.scopeBranchId == null && this.transactions.branchId)
      data.scopeBranchId = this.transactions.branchId;
    const tenant = await this.currentBranch(manager);
    let owner = data.scopeBranchId as string | null | undefined;
    if (tenant) {
      if (table === 'permission')
        throw new ForbiddenException('System permissions are read-only');
      if (table === 'branch' && (!update || data.id !== tenant))
        throw new ForbiddenException('Cannot create or move branches');
      if (owner !== undefined && owner !== null && owner !== tenant)
        throw new ForbiddenException('Wrong branch');
      if (update && 'scopeBranchId' in data && owner !== tenant)
        throw new ForbiddenException('Cannot change record ownership');
      if (previous && previous.scopeBranchId !== tenant)
        throw new ForbiddenException('Shared configuration is read-only');
      if (table === 'staff' && staffType(data.type) === 'SUPER_ADMIN')
        throw new ForbiddenException(
          'Cannot grant system administrator access',
        );
      if (
        table === 'role' &&
        typeof data.code === 'string' &&
        [
          'super_admin',
          'branch_admin',
          'super_hrm',
          'work_shift_employee',
        ].includes(data.code.trim().toLowerCase())
      )
        throw new ForbiddenException('Protected administrator role');
      owner = tenant;
    } else if (table === 'branch') {
      data.id ??= randomUUID();
      owner = data.id as string;
    } else if (table === 'staff' && staffType(data.type) === 'SUPER_ADMIN') {
      owner = null;
    }
    const rules = await manager.query<ReferenceRule[]>(
      "SELECT source_column,target_table,target_column,json_key,mode FROM branch_security.reference_rule WHERE source_table=$1 ORDER BY (mode='hint')",
      [table],
    );
    for (const rule of rules) {
      const column = metadata.columns.find(
        (c) => c.databaseName === rule.source_column,
      );
      if (!column)
        throw new Error(
          `Unknown branch reference column: ${table}.${rule.source_column}`,
        );
      let value: unknown = column.getEntityValue(data);
      if (rule.json_key)
        value =
          value && typeof value === 'object'
            ? (value as Row)[rule.json_key]
            : undefined;
      if (value == null || value === '') continue;
      if (typeof value !== 'string')
        throw new ForbiddenException('Invalid branch reference');
      if (rule.mode === 'hint' && owner != null) continue;
      // Direct update()/query-builder events do not include the previous row.
      // A root operation changing references must load + save the entity instead.
      if (
        update &&
        !tenant &&
        !previous &&
        data.scopeBranchId === undefined &&
        rule.mode === 'enforce'
      )
        throw new ForbiddenException(
          'Load and save the entity before changing branch references',
        );
      // Danh mục dùng chung: chi nhánh chỉ đọc nên không khóa được (FOR SHARE cần policy UPDATE);
      // FK vẫn chặn xóa bản ghi cha đang được tham chiếu.
      const lock = [
        'role',
        'permission',
        'role_permission',
        ...GLOBAL_CATALOG_TABLES,
      ].includes(rule.target_table)
        ? ''
        : ' FOR SHARE';
      const parents = await manager.query<{ scope_branch_id: string | null }[]>(
        `SELECT scope_branch_id FROM public.${ident(rule.target_table)} WHERE ${ident(rule.target_column)}::text=$1${lock}`,
        [value],
      );
      const parent = parents[0];
      if (tenant && rule.mode === 'enforce' && !parent)
        throw new ForbiddenException(
          'Reference is outside branch or does not exist',
        );
      if (parent?.scope_branch_id != null) {
        if (owner == null) owner = parent.scope_branch_id;
        else if (rule.mode === 'enforce' && owner !== parent.scope_branch_id)
          throw new ForbiddenException('Cross-branch reference');
      }
    }
    if (table === 'staff' && staffType(data.type) === 'SUPER_ADMIN')
      owner = null;
    // An update of a partial object must never clear the existing ownership.
    if (!update || data.scopeBranchId !== undefined || tenant || owner != null)
      data.scopeBranchId = owner ?? null;
  }
}
