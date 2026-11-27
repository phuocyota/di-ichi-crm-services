import { ForbiddenException } from '@nestjs/common';
import type { DataSource, EntityManager } from 'typeorm';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { hasRolePermission } from './role-permission.query';

/** Quyền chung: sửa/xóa bản ghi do người khác tạo (cấp cho vai trò quản lý trong Cài đặt hệ thống). */
export const RECORD_MANAGE_OTHERS_PERMISSION = 'record.manageOthers';

export const RECORD_PERMISSIONS = [
  {
    code: RECORD_MANAGE_OTHERS_PERMISSION,
    name: 'Sửa/xóa bản ghi do người khác tạo',
  },
];

export const RECORD_PERMISSION_GROUPS = [
  { key: 'record', label: 'Quyền chung' },
];

const hasAnyPermission = async (
  manager: DataSource | EntityManager,
  userId: string,
  codes: string[],
) => {
  for (const code of codes) {
    if (await hasRolePermission(manager, userId, code)) return true;
  }
  return false;
};

/**
 * Quy tắc mặc định khi sửa/xóa bản ghi (đi cùng `@Permission(..., { ownRecord: true })`):
 * - admin hoặc người tạo bản ghi: luôn được, không cần quyền `*.update/*.delete`;
 * - bản ghi của người khác: cần một trong `permissions` và thêm `record.manageOthers`
 *   (hoặc `allowOthers` do module tự xác định, ví dụ Sale phụ trách lead).
 */
export async function assertCanMutateRecord(
  manager: DataSource | EntityManager,
  user: JwtPayload,
  options: {
    createdBy: string | null | undefined;
    permissions: string[];
    message: string;
    allowOthers?: boolean;
  },
): Promise<void> {
  if (isAdministrator(user.userType)) return;
  if (options.createdBy && options.createdBy === user.userId) return;
  if (await hasAnyPermission(manager, user.userId, options.permissions)) {
    if (options.allowOthers) return;
    if (
      await hasRolePermission(
        manager,
        user.userId,
        RECORD_MANAGE_OTHERS_PERMISSION,
      )
    )
      return;
  }
  throw new ForbiddenException(options.message);
}
