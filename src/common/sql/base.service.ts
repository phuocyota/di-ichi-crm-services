import {
  BadRequestException,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import type {
  DeepPartial,
  EntityManager,
  FindManyOptions,
  FindOptionsWhere,
  Repository,
} from 'typeorm';
import type { JwtPayload } from '../interface/jwt-payload.interface';
export interface CrudPage<T> {
  page: number;
  size: number;
  total: number;
  data: T[];
}
type Row = Record<string, unknown>;
export interface CrudArguments {
  create: unknown[];
  findAll: unknown[];
  findOne: unknown[];
  update: unknown[];
  remove: unknown[];
}
/** DTO signatures for entity services; infrastructure can override its own signatures. */
export interface ResourceCrudArguments<
  Create,
  Update,
  Query,
> extends CrudArguments {
  create: [dto: Create, user: JwtPayload];
  findAll: [query?: Query, user?: JwtPayload];
  findOne: [id: string];
  update: [id: string, dto: Update, user: JwtPayload];
  remove: [id: string];
}
/** Persistence engine contract, independent of a concrete CRM implementation. */
export interface CrudEngine {
  create(resource: string, body: Row, user: JwtPayload): Promise<Row>;
  findAll(
    resource: string,
    query: Row,
    user?: JwtPayload,
  ): Promise<CrudPage<Row>>;
  findOne(resource: string, id: string): Promise<Row>;
  update(
    resource: string,
    id: string,
    body: Row,
    user: JwtPayload,
  ): Promise<Row>;
  remove(resource: string, id: string): Promise<Row>;
  execute<R>(work: (manager: EntityManager) => Promise<R>): Promise<R>;
}
interface ResourceBinding {
  resource: string;
  engine: CrudEngine;
}

/** Common CRUD contract for every service. Entity services bind their repository/engine. */
export abstract class BaseService<
  Entity extends object = object,
  List = unknown,
  Args extends CrudArguments = CrudArguments,
> {
  protected readonly baseRepository?: Repository<Entity>;
  private readonly baseBinding?: ResourceBinding;
  constructor(source?: Repository<Entity> | ResourceBinding) {
    if (source && 'engine' in source) this.baseBinding = source;
    else this.baseRepository = source;
  }

  private repository(method: string): Repository<Entity> {
    if (!this.baseRepository)
      throw new NotImplementedException(
        `${this.constructor.name} chưa cấu hình CRUD cho ${method}`,
      );
    return this.baseRepository;
  }
  create(...args: Args['create']): Promise<Entity> {
    const [dto, user, manager] = args as [Row, JwtPayload, EntityManager?];
    if (this.baseBinding)
      return this.baseBinding.engine.create(
        this.baseBinding.resource,
        { ...dto },
        user,
      ) as Promise<Entity>;
    const original = this.repository('create');
    const repo = manager ? manager.getRepository(original.target) : original;
    return repo.save(
      repo.create({ ...dto, createdBy: user.userId } as DeepPartial<Entity>),
    );
  }
  findAll(...args: Args['findAll']): Promise<List> {
    if (this.baseBinding)
      return this.baseBinding.engine.findAll(
        this.baseBinding.resource,
        { ...(args[0] as Row) },
        args[1] as JwtPayload | undefined,
      ) as Promise<List>;
    return this.repository('findAll').find(
      args[0] as FindManyOptions<Entity> | undefined,
    ) as Promise<List>;
  }
  async findOne(...args: Args['findOne']): Promise<Entity> {
    const [id] = args as [string];
    if (this.baseBinding)
      return this.baseBinding.engine.findOne(
        this.baseBinding.resource,
        id,
      ) as Promise<Entity>;
    const repo = this.repository('findOne');
    if (typeof id !== 'string' || !id.trim())
      throw new BadRequestException('id là bắt buộc');
    const row = await repo.findOne({
      where: { id } as unknown as FindOptionsWhere<Entity>,
    });
    if (!row)
      throw new NotFoundException(`${repo.metadata.name} không tồn tại`);
    return row;
  }
  async findById(...args: Args['findOne']): Promise<Entity | null> {
    try {
      return await this.findOne(...args);
    } catch (error) {
      if (error instanceof NotFoundException) return null;
      throw error;
    }
  }
  async findByIds(ids: string[], ...context: unknown[]): Promise<Entity[]> {
    return Promise.all(
      ids.map((id) => this.findOne(...([id, ...context] as Args['findOne']))),
    );
  }
  async update(...args: Args['update']): Promise<Entity> {
    const [id, dto, user] = args as [string, Row, JwtPayload];
    if (this.baseBinding)
      return this.baseBinding.engine.update(
        this.baseBinding.resource,
        id,
        { ...dto },
        user,
      ) as Promise<Entity>;
    const repo = this.repository('update');
    const row = await this.findOne(...([id, user] as Args['findOne']));
    Object.assign(row, dto, { updatedBy: user.userId });
    return repo.save(row);
  }
  async remove(...args: Args['remove']): Promise<unknown> {
    const [id] = args as [string];
    if (this.baseBinding)
      return this.baseBinding.engine.remove(this.baseBinding.resource, id);
    const repo = this.repository('remove');
    return repo.remove(await this.findOne(...args));
  }
  /** Aliases dispatch through overrides so specialized authorization/deletion rules are retained. */
  delete(...args: Args['remove']): Promise<unknown> {
    return this.remove(...args);
  }
  hardDelete(...args: Args['remove']): Promise<unknown> {
    return this.remove(...args);
  }

  runInTransaction<R>(
    work: (manager: EntityManager) => Promise<R>,
  ): Promise<R> {
    if (this.baseBinding) return this.baseBinding.engine.execute(work);
    return this.repository('runInTransaction').manager.transaction(work);
  }
}
