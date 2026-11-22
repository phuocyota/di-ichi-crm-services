import type { DataSource, EntityManager } from 'typeorm';
import { CRM_ENTITY_MAP } from 'src/modules/entities';

/**
 * Kiểm tra tài khoản có quyền `code` thông qua vai trò được gán (user_role → role_permission → permission).
 * Không xét loại người dùng: nơi gọi tự quyết định có cho quản trị viên bỏ qua hay không.
 */
export function hasRolePermission(
  manager: DataSource | EntityManager,
  userId: string,
  code: string,
): Promise<boolean> {
  return manager
    .getRepository(CRM_ENTITY_MAP.userRole)
    .createQueryBuilder('userRole')
    .innerJoin(
      CRM_ENTITY_MAP.rolePermission,
      'rolePermission',
      'rolePermission.roleId = userRole.roleId',
    )
    .innerJoin(
      CRM_ENTITY_MAP.permission,
      'permission',
      'permission.id = rolePermission.permissionId',
    )
    .where('userRole.userId = :userId', { userId })
    .andWhere('permission.code = :permission', { permission: code })
    .getExists();
}

/**
 * Tài khoản có vai trò toàn cục `code` (bản ghi vai trò `scope_branch_id IS NULL`, do seed tạo).
 * Vai trò cùng mã nhưng thuộc một chi nhánh không được công nhận.
 * Gọi ngoài phạm vi chi nhánh: vai trò toàn cục không đọc được dưới RLS của chi nhánh.
 */
export function hasGlobalRole(
  manager: DataSource | EntityManager,
  userId: string,
  code: string,
): Promise<boolean> {
  return manager
    .getRepository(CRM_ENTITY_MAP.userRole)
    .createQueryBuilder('userRole')
    .innerJoin(CRM_ENTITY_MAP.role, 'role', 'role.id = userRole.roleId')
    .where('userRole.userId = :userId', { userId })
    .andWhere('role.code = :code', { code })
    .andWhere('role.scopeBranchId IS NULL')
    .getExists();
}
