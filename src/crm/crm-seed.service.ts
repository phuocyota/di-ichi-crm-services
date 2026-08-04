import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { CRM_RESOURCES } from './crm.resources';
import { CRM_ENTITY_MAP } from 'src/modules/entities';

@Injectable()
export class CrmSeedService implements OnApplicationBootstrap {
  constructor(private readonly dataSource: DataSource) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const roleRepo = manager.getRepository(CRM_ENTITY_MAP.role);
      const permissionRepo = manager.getRepository(CRM_ENTITY_MAP.permission);
      const rolePermissionRepo = manager.getRepository(
        CRM_ENTITY_MAP.rolePermission,
      );

      await roleRepo.upsert(
        { code: 'super_admin', name: 'Quản trị toàn hệ thống' },
        ['code'],
      );
      const role = (await roleRepo.findOneByOrFail({
        code: 'super_admin',
      })) as { id: string };
      const definitions = CRM_RESOURCES.flatMap((resource) =>
        ['read', 'create', 'update', 'delete'].map((action) => ({
          code: `${resource.name}.${action}`,
          name: `${action} ${resource.label}`,
        })),
      );
      await permissionRepo.upsert(definitions, ['code']);
      const permissions = (await permissionRepo.findBy({
        code: In(definitions.map((definition) => definition.code)),
      })) as Array<{ id: string }>;
      await rolePermissionRepo.upsert(
        permissions.map((permission) => ({
          roleId: role.id,
          permissionId: permission.id,
        })),
        ['roleId', 'permissionId'],
      );
    });
  }
}
