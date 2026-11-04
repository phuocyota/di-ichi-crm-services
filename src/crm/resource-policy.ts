import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import type { EntityManager } from 'typeorm';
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
