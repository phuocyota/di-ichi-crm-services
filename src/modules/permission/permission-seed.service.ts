import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { BaseService } from 'src/common/sql/base.service';
import { CRM_ENTITY_MAP } from 'src/modules/entities';
import { DataSource, In } from 'typeorm';
import { CRM_RESOURCES } from '../resource-definitions';
import { SHIFT_REPORT_PERMISSIONS } from '../shift-report/shift-report.permissions';
import { WORK_SHIFT_PERMISSIONS } from '../work-shifts/work-shift.permissions';

@Injectable()
export class PermissionSeedService
  extends BaseService
  implements OnApplicationBootstrap
{
  constructor(private readonly dataSource: DataSource) {
    super();
  }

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
      const definitions = [
        ...CRM_RESOURCES.flatMap((resource) =>
          ['read', 'create', 'update', 'delete'].map((action) => ({
            code: `${resource.name}.${action}`,
            name: `${action} ${resource.label}`,
          })),
        ),
        ...SHIFT_REPORT_PERMISSIONS.map((permission) => ({ ...permission })),
        ...WORK_SHIFT_PERMISSIONS.map((permission) => ({ ...permission })),
      ];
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
