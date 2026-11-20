import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { UserType } from 'src/common/enum/user-type.enum';
import { BaseService } from 'src/common/sql/base.service';
import {
  Brackets,
  DataSource,
  EntityManager,
  EntityTarget,
  ObjectLiteral,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { CrmResourceDefinition } from './crm.types';
import {
  CRM_DEFINITIONS,
  CRM_ENTITIES,
  MutationContext,
  MutationResult,
  Payload,
  ResourceCleanup,
  ResourcePolicy,
  ScopedReadContext,
} from './resource-policy';
@Injectable()
export class CrmService extends BaseService {
  private readonly definitions: Map<string, CrmResourceDefinition>;
  private readonly policies = new Map<string, ResourcePolicy[]>();
  private readonly cleanups: ResourceCleanup[] = [];
  constructor(
    private readonly dataSource: DataSource,
    @Inject(CRM_DEFINITIONS) definitions: CrmResourceDefinition[],
    @Inject(CRM_ENTITIES)
    private readonly targets: Record<string, EntityTarget<ObjectLiteral>>,
  ) {
    super();

    this.definitions = new Map(definitions.map((d) => [d.name, d]));
  }
  get manager() {
    return this.dataSource.manager;
  }
  registerPolicy(resource: string, policy: ResourcePolicy) {
    this.getDefinition(resource);
    const policies = this.policies.get(resource) ?? [];
    if (!policies.includes(policy)) policies.push(policy);
    this.policies.set(resource, policies);
  }
  registerCleanup(cleanup: ResourceCleanup) {
    this.cleanups.push(cleanup);
  }
  async prepareInput(
    definition: CrmResourceDefinition,
    body: Payload,
    partial: boolean,
    state: Payload,
  ) {
    let input = { ...body };
    for (const policy of this.policies.get(definition.name) ?? [])
      if (policy.prepareInput)
        input = await policy.prepareInput(input, partial, state);
    return this.preparePayload(definition, input);
  }
  private async invoke(
    hook: 'beforeCreate' | 'beforeUpdate' | 'beforeSave' | 'afterCreate',
    ctx: MutationContext,
  ) {
    for (const policy of this.policies.get(ctx.definition.name) ?? [])
      await policy[hook]?.(ctx);
  }
  private async afterMutation(ctx: MutationResult) {
    for (const policy of this.policies.get(ctx.definition.name) ?? [])
      await policy.afterMutation?.(ctx);
  }
  async beforeSave(
    ctx: Omit<MutationContext, 'record'> & { record?: Payload },
  ) {
    await this.invoke('beforeSave', { ...ctx, record: ctx.record ?? {} });
  }
  async create(resourceName: string, body: Payload, user: JwtPayload) {
    const definition = this.getDefinition(resourceName);
    const state: Payload = {};
    const data = await this.prepareInput(definition, body, false, state);
    return this.execute(async (manager) => {
      const ctx: MutationContext = {
        manager,
        definition,
        data,
        user,
        state,
        record: {},
      };
      await this.invoke('beforeCreate', ctx);
      await this.ensureForeignKeys(manager, definition, data);
      await this.beforeSave(ctx);
      const repo = this.getRepository(manager, definition.name);
      ctx.record = await repo.save(
        repo.create({ ...data, createdBy: user.userId }),
      );
      ctx.id = String(ctx.record.id);
      await this.invoke('afterCreate', ctx);
      await this.afterMutation(ctx);
      return this.toResponse(definition, ctx.record);
    });
  }
  async findAll(resourceName: string, query: Payload, user?: JwtPayload) {
    const definition = this.getDefinition(resourceName);
    // Giáo viên/học viên đọc theo phạm vi lớp của mình; resource chưa khai báo scopeRead thì từ chối.
    const scopedPolicies =
      user?.userType === UserType.TEACHER || user?.userType === UserType.STUDENT
        ? (this.policies.get(definition.name) ?? []).filter(
            (policy) => 'scopeRead' in policy,
          )
        : null;
    if (scopedPolicies && !scopedPolicies.length)
      throw new ForbiddenException('Bạn không có quyền xem dữ liệu này');
    const scopedFields = scopedPolicies?.some(
      (policy) => policy.scopedReadFields,
    )
      ? new Set([
          'id',
          ...scopedPolicies.flatMap((policy) => policy.scopedReadFields ?? []),
        ])
      : null;
    const readable = (property: string) =>
      !scopedFields || scopedFields.has(property);
    const page = Number(query.page ?? 1);
    const size = Number(query.size ?? 10);
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(size) ||
      size < 1 ||
      size > 100
    ) {
      throw new BadRequestException('page và size không hợp lệ');
    }
    const repo = this.getRepository(this.dataSource, definition.name);
    const qb = repo.createQueryBuilder('item');
    const allowedQuery = new Set([
      'page',
      'size',
      'search',
      ...definition.columns
        .filter((column) => !column.hidden && readable(column.property))
        .map((column) => column.property),
    ]);
    // DTO query sau transform có sẵn các field khai báo với giá trị undefined: chỉ xét field thực sự gửi lên.
    const invalidQuery = Object.keys(query).find(
      (key) => query[key] !== undefined && !allowedQuery.has(key),
    );
    if (invalidQuery) {
      throw new BadRequestException(`Query ${invalidQuery} không hợp lệ`);
    }

    for (const column of definition.columns) {
      if (column.hidden || !readable(column.property)) continue;
      const value = query[column.property];
      if (value !== undefined && value !== '') {
        qb.andWhere(`item.${column.property} = :${column.property}`, {
          [column.property]: value,
        });
      }
    }

    if (query.search !== undefined && typeof query.search !== 'string') {
      throw new BadRequestException('search phải là chuỗi');
    }
    const search = (query.search ?? '').trim();
    const searchable = definition.columns.filter(
      (column) => column.search && readable(column.property),
    );
    if (search && searchable.length) {
      qb.andWhere(
        new Brackets((nested) => {
          searchable.forEach((column, index) => {
            const sql = `item.${column.property} ILIKE :search`;
            if (index === 0) nested.where(sql);
            else nested.orWhere(sql);
          });
        }),
        { search: `%${search}%` },
      );
    }

    const scope: ScopedReadContext | null =
      scopedPolicies && user
        ? { qb, alias: 'item', manager: repo.manager, user }
        : null;
    if (scope)
      for (const policy of scopedPolicies!) await policy.scopeRead!(scope);

    qb.orderBy('item.createdAt', 'DESC')
      .skip((page - 1) * size)
      .take(size);
    const [records, total] = await qb.getManyAndCount();
    let data = records.map((record) => this.toResponse(definition, record));
    if (scope) {
      if (scopedFields)
        data = data.map((row) =>
          Object.fromEntries(
            Object.entries(row).filter(([key]) => scopedFields.has(key)),
          ),
        );
      for (const policy of scopedPolicies!)
        await policy.presentScopedRead?.(data, scope);
    }
    return { page, size, total, data };
  }

  async findOne(resourceName: string, id: string) {
    const definition = this.getDefinition(resourceName);
    const record = await this.getRepository(
      this.dataSource,
      definition.name,
    ).findOne({ where: { id } });
    if (!record) {
      throw new NotFoundException(`${definition.label} không tồn tại`);
    }
    return this.toResponse(definition, record);
  }

  async update(
    resourceName: string,
    id: string,
    body: Payload,
    user: JwtPayload,
  ) {
    const definition = this.getDefinition(resourceName);
    const state: Payload = {};
    const data = await this.prepareInput(definition, body, true, state);
    return this.execute(async (manager) => {
      const repo = this.getRepository(manager, definition.name);
      const lock = (this.policies.get(definition.name) ?? []).some(
        (p) => p.lockOnUpdate,
      );
      const record = await repo.findOne({
        where: { id },
        ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
      });
      if (!record)
        throw new NotFoundException(`${definition.label} không tồn tại`);
      const ctx: MutationContext = {
        manager,
        definition,
        data,
        record,
        previous: { ...record },
        id,
        user,
        state,
      };
      await this.invoke('beforeUpdate', ctx);
      await this.ensureForeignKeys(manager, definition, data);
      await this.beforeSave(ctx);
      Object.assign(record, data, { updatedBy: user.userId });
      ctx.record = await repo.save(record);
      await this.afterMutation(ctx);
      return this.toResponse(definition, ctx.record);
    });
  }
  async remove(resourceName: string, id: string) {
    const definition = this.getDefinition(resourceName);
    return this.execute(async (manager) => {
      const repo = this.getRepository(manager, definition.name);
      const record = await repo.findOne({ where: { id } });
      if (!record)
        throw new NotFoundException(`${definition.label} không tồn tại`);
      for (const cleanup of this.cleanups)
        await cleanup.beforeRemove(manager, definition.name, id);
      await repo.remove(record);
      await this.afterMutation({
        manager,
        definition,
        data: {},
        record,
        id,
        state: {},
      });
      return this.toResponse(definition, record);
    });
  }
  getDefinition(name: string): CrmResourceDefinition {
    const definition = this.definitions.get(name);
    if (!definition) {
      throw new NotFoundException('Tài nguyên không tồn tại');
    }
    return definition;
  }

  private preparePayload(
    definition: CrmResourceDefinition,
    input: Payload,
  ): Payload {
    const body = Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== undefined),
    );
    const writable = new Map(
      definition.columns.map((column) => [column.property, column]),
    );
    const calculated = new Set([
      'createdBy',
      'updatedBy',
      'createdAt',
      'updatedAt',
    ]);
    for (const policy of this.policies.get(definition.name) ?? [])
      for (const field of policy.readOnlyFields ?? []) calculated.add(field);
    const result: Payload = {};
    for (const [key, value] of Object.entries(body)) {
      const column = writable.get(key);
      if (!column || calculated.has(key)) {
        throw new BadRequestException(`Field ${key} không hợp lệ hoặc chỉ đọc`);
      }
      const normalizedValue = value === '' && column.nullable ? null : value;
      result[key] = normalizedValue;
    }

    return result;
  }

  async ensureForeignKeys(
    manager: EntityManager,
    definition: CrmResourceDefinition,
    data: Payload,
  ) {
    for (const column of definition.columns.filter((item) => item.target)) {
      const id = data[column.property];
      if (id === undefined || id === null) continue;
      if (typeof id !== 'string') {
        throw new ConflictException(`${column.property} không hợp lệ`);
      }
      const exists = await this.getRepository(manager, column.target!).exists({
        where: { id },
      });
      if (!exists) {
        throw new ConflictException(
          `${column.property} không tham chiếu đến dữ liệu tồn tại`,
        );
      }
    }
  }

  toResponse(definition: CrmResourceDefinition, record: Payload) {
    const response = { ...record };
    for (const column of definition.columns) {
      if (column.hidden) delete response[column.property];
    }
    return response;
  }

  getRepository(source: DataSource | EntityManager, resource: string) {
    const target = this.targets[resource];
    if (!target) throw new NotFoundException('Entity không tồn tại');
    return source.getRepository(target) as unknown as Repository<Payload>;
  }

  async execute<T>(callback: (manager: EntityManager) => Promise<T>) {
    try {
      return await this.dataSource.transaction(callback);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = (error.driverError as { code?: string }).code;
        if (code === '23505') throw new ConflictException('Dữ liệu đã tồn tại');
        if (code === '23503') {
          throw new ConflictException('Dữ liệu liên quan không hợp lệ');
        }
      }
      throw error;
    }
  }
}
