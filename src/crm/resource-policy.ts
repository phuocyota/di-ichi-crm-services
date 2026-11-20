import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import type { EntityManager, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import type { CrmResourceDefinition } from './crm.types';
export type Payload = Record<string, unknown>;
export interface MutationContext {
  manager: EntityManager;
  definition: CrmResourceDefinition;
  data: Payload;
  record: Payload;
  previous?: Payload;
  id?: string;
  user: JwtPayload;
  state: Payload;
}
export type MutationResult = Omit<MutationContext, 'user'> & {
  user?: JwtPayload;
};
/** Ngữ cảnh đọc theo phạm vi người dùng cổng học tập (giáo viên, học viên) cho GET danh sách CRUD. */
export interface ScopedReadContext {
  qb: SelectQueryBuilder<ObjectLiteral>;
  alias: string;
  manager: EntityManager;
  user: JwtPayload;
}
export interface ResourcePolicy {
  readOnlyFields?: readonly string[];
  lockOnUpdate?: boolean;
  prepareInput?(
    body: Payload,
    partial: boolean,
    state: Payload,
  ): Payload | Promise<Payload>;
  beforeCreate?(context: MutationContext): void | Promise<unknown>;
  beforeUpdate?(context: MutationContext): void | Promise<unknown>;
  beforeSave?(context: MutationContext): void | Promise<unknown>;
  afterCreate?(context: MutationContext): void | Promise<unknown>;
  afterMutation?(context: MutationResult): void | Promise<unknown>;
  /**
   * Bắt buộc lọc dòng khi giáo viên/học viên đọc danh sách; resource không có hook này thì engine từ chối.
   * Chỉ dùng tham số có tiền tố `scope` để không trùng bộ lọc query.
   */
  scopeRead?(context: ScopedReadContext): void | Promise<void>;
  /** Cột được trả (và được lọc/tìm kiếm) khi đọc theo phạm vi; luôn kèm id. Bỏ trống: mọi cột hiển thị. */
  scopedReadFields?: readonly string[];
  /** Bổ sung dữ liệu hiển thị cho kết quả đọc theo phạm vi (tên phòng, giáo án...). */
  presentScopedRead?(
    rows: Payload[],
    context: ScopedReadContext,
  ): void | Promise<void>;
}
export interface ResourceCleanup {
  beforeRemove(
    manager: EntityManager,
    resource: string,
    id: string,
  ): Promise<unknown>;
}
export const CRM_DEFINITIONS = Symbol('CRM_DEFINITIONS');
export const CRM_ENTITIES = Symbol('CRM_ENTITIES');
