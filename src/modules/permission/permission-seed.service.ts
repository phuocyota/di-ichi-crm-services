import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { BaseService } from 'src/common/sql/base.service';
import { CRM_ENTITY_MAP } from 'src/modules/entities';
import { DataSource, In } from 'typeorm';
import { CRM_RESOURCES } from '../resource-definitions';
import { POTENTIAL_CANDIDATE_PERMISSIONS } from '../potential-candidate/potential-candidate.permissions';
import { SHIFT_REPORT_PERMISSIONS } from '../shift-report/shift-report.permissions';
import { RECORD_PERMISSIONS } from './record-ownership';
import {
  HR_SCHEDULER_ROLE,
  SUPER_HRM_ROLE,
  WORK_SHIFT_ASSIGN_PERMISSION,
  WORK_SHIFT_ATTENDANCE_CORRECT_PERMISSION,
  WORK_SHIFT_DEPARTMENT_MANAGE_PERMISSION,
  WORK_SHIFT_EMPLOYEE_CREATE_PERMISSION,
  WORK_SHIFT_EMPLOYEE_UPDATE_PERMISSION,
  WORK_SHIFT_EMPLOYEE_DELETE_PERMISSION,
  WORK_SHIFT_TEACHER_MANAGE_PERMISSION,
  WORK_SHIFT_EMPLOYEE_ROLE,
  WORK_SHIFT_PERMISSIONS,
} from '../work-shifts/work-shift.permissions';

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
        ...POTENTIAL_CANDIDATE_PERMISSIONS.map((permission) => ({
          ...permission,
        })),
        ...RECORD_PERMISSIONS.map((permission) => ({ ...permission })),
      ];
      await permissionRepo.upsert(definitions, ['code']);
      const permissions = (await permissionRepo.findBy({
        code: In(definitions.map((definition) => definition.code)),
      })) as Array<{ id: string; code: string }>;
      // Quyền ghi trong HRM cấp qua vai trò riêng của HRM.
      await rolePermissionRepo.upsert(
        permissions
          .filter(
            (permission) =>
              permission.code !== WORK_SHIFT_ASSIGN_PERMISSION &&
              permission.code !== WORK_SHIFT_EMPLOYEE_CREATE_PERMISSION &&
              permission.code !== WORK_SHIFT_EMPLOYEE_UPDATE_PERMISSION &&
              permission.code !== WORK_SHIFT_DEPARTMENT_MANAGE_PERMISSION &&
              permission.code !== WORK_SHIFT_ATTENDANCE_CORRECT_PERMISSION &&
              permission.code !== WORK_SHIFT_EMPLOYEE_DELETE_PERMISSION &&
              permission.code !== WORK_SHIFT_TEACHER_MANAGE_PERMISSION,
          )
          .map((permission) => ({
            roleId: role.id,
            permissionId: permission.id,
          })),
        ['roleId', 'permissionId'],
      );
      // hr_scheduler: một chi nhánh; super_hrm: mọi chi nhánh (chỉ SUPER_ADMIN gán).
      for (const definition of [
        HR_SCHEDULER_ROLE,
        SUPER_HRM_ROLE,
        WORK_SHIFT_EMPLOYEE_ROLE,
      ]) {
        await roleRepo.upsert(
          { code: definition.code, name: definition.name },
          ['code'],
        );
        const seededRole = (await roleRepo.findOneByOrFail({
          code: definition.code,
        })) as { id: string };
        await rolePermissionRepo.upsert(
          permissions
            .filter((permission) =>
              definition.permissions.includes(permission.code),
            )
            .map((permission) => ({
              roleId: seededRole.id,
              permissionId: permission.id,
            })),
          ['roleId', 'permissionId'],
        );
      }
    });
  }
}
