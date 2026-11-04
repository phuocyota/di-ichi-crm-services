import { Injectable } from '@nestjs/common';
import { CrmService } from 'src/crm/crm.service';
import type { ResourceCleanup } from 'src/crm/resource-policy';
import type { EntityManager } from 'typeorm';
import { CRM_ENTITY_MAP } from '../entities';
@Injectable()
export class AuditLogCleanup implements ResourceCleanup {
  constructor(crm: CrmService) {
    crm.registerCleanup(this);
  }
  beforeRemove(manager: EntityManager, resource: string, id: string) {
    return manager
      .getRepository(CRM_ENTITY_MAP.auditLog)
      .delete({ entityType: resource, entityId: id });
  }
}
