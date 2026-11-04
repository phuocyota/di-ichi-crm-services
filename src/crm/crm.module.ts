import { DynamicModule, Module } from '@nestjs/common';
import type { EntityTarget, ObjectLiteral } from 'typeorm';
import { CrmService } from './crm.service';
import type { CrmResourceDefinition } from './crm.types';
import { CRM_DEFINITIONS, CRM_ENTITIES } from './resource-policy';
@Module({})
export class CrmModule {
  static register(
    definitions: CrmResourceDefinition[],
    entities: Record<string, EntityTarget<ObjectLiteral>>,
  ): DynamicModule {
    return {
      module: CrmModule,
      providers: [
        CrmService,
        { provide: CRM_DEFINITIONS, useValue: definitions },
        { provide: CRM_ENTITIES, useValue: entities },
      ],
      exports: [CrmService],
    };
  }
}
