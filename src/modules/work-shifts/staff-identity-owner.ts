import { ConflictException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';

export interface StaffIdentityOwner {
  field: 'code' | 'email';
  owner_kind: 'staff' | 'student' | 'account';
  owner_code: string | null;
  owner_name: string | null;
  owner_type: string | null;
  owner_status: string | null;
  branch_name: string | null;
  deleted: boolean;
}

const TYPE_LABEL: Record<string, string> = {
  TEACHER: 'Giáo viên',
  ADMIN: 'Quản trị chi nhánh',
  SUPER_ADMIN: 'Quản trị hệ thống',
  KINH_DOANH: 'Nhân viên kinh doanh',
  CSKH: 'CSKH',
  SALE: 'Sale',
  HRM: 'Nhân sự HRM',
};

/** Tra người đang giữ mã/email trên mọi chi nhánh (hàm DB bỏ qua RLS chi nhánh, chỉ trả cột nhận diện). */
export async function findStaffIdentityOwners(
  manager: EntityManager,
  code: string | undefined,
  email: string | undefined,
  exceptStaffId?: string,
): Promise<StaffIdentityOwner[]> {
  if (!code && !email) return [];
  return manager.query<StaffIdentityOwner[]>(
    'SELECT * FROM branch_security.staff_identity_owner($1, $2, $3)',
    [code || null, email || null, exceptStaffId ?? null],
  );
}

/** "Nguyễn A (mã GV01, Giáo viên, đã nghỉ việc) – Cơ sở Quận 1" */
export function describeOwner(owner: StaffIdentityOwner): string {
  const kind =
    owner.owner_kind === 'student'
      ? 'Học viên'
      : owner.owner_kind === 'account'
        ? 'Tài khoản hệ thống'
        : (owner.owner_type && TYPE_LABEL[owner.owner_type.toUpperCase()]) ||
          owner.owner_type ||
          'Nhân sự';
  const state = owner.deleted
    ? 'đã xóa'
    : owner.owner_status && owner.owner_status !== 'active'
      ? 'đã nghỉ việc / ngưng hoạt động'
      : 'đang hoạt động';
  const details = [
    owner.owner_code ? `mã ${owner.owner_code}` : null,
    kind,
    state,
  ].filter(Boolean);
  const who = owner.owner_name || 'Không rõ tên';
  return `${who} (${details.join(', ')})${owner.branch_name ? ` – ${owner.branch_name}` : ''}`;
}

const isRetired = (owner: StaffIdentityOwner) =>
  owner.deleted ||
  (!!owner.owner_status && owner.owner_status.toLowerCase() === 'inactive');

export function identityConflict(
  owners: StaffIdentityOwner[],
  code?: string,
  email?: string,
): ConflictException {
  const lines = owners.map((owner) =>
    owner.field === 'code'
      ? `Mã nhân viên "${code}" đang được dùng bởi ${describeOwner(owner)}.${isRetired(owner) ? ' Mã nhân viên không dùng lại, vui lòng đặt mã mới.' : ''}`
      : `Email "${email}" đang được dùng bởi ${describeOwner(owner)}.`,
  );
  return new ConflictException([...new Set(lines)].join(' '));
}
