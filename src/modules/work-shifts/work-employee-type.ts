/**
 * Phân loại nhân viên CSKH / Sale đủ điều kiện phân ca, dựa trên loại nhân sự, chức vụ và vai trò.
 * Bộ mã giữ đồng nhất với bản phân loại trước đây ở CRM (`workScheduleEmployees.js`).
 */
export type WorkEmployeeType = 'cskh' | 'sale';

const canonical = (value: string | null | undefined) =>
  (value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

const CARE_CODES = new Set([
  'CSKH',
  'CS_KH',
  'CUSTOMER_CARE',
  'CUSTOMER_SERVICE',
  'CUSTOMER_SUPPORT',
  'CHAM_SOC_KHACH_HANG',
  'NHAN_VIEN_CSKH',
  'NHAN_VIEN_CHAM_SOC_KHACH_HANG',
]);
const SALE_CODES = new Set([
  'SALE',
  'SALES',
  'NV_SALE',
  'NV_SALES',
  'SALES_STAFF',
  'NHAN_VIEN_SALE',
  'NHAN_VIEN_SALES',
  'NHAN_VIEN_KINH_DOANH',
  'TU_VAN_TUYEN_SINH',
  'NHAN_VIEN_TU_VAN_TUYEN_SINH',
]);
const EXCLUDED_TYPES = new Set([
  'TEACHER',
  'GIAO_VIEN',
  'ADMIN',
  'SUPER_ADMIN',
  'STUDENT',
  // Nhân sự HRM phân lịch cho người khác, không được phân ca/chấm công.
  'HRM',
]);
const INACTIVE_STATUSES = new Set([
  'INACTIVE',
  'PAUSED',
  'RESIGNED',
  'TERMINATED',
]);

/** Nhân sự có thể được phân ca nhân viên (không phải giáo viên/quản trị/học viên, còn làm việc). */
export function isSchedulableStaff(staff: {
  type?: string | null;
  status?: string | null;
}) {
  return (
    !EXCLUDED_TYPES.has(canonical(staff.type)) &&
    !INACTIVE_STATUSES.has(canonical(staff.status))
  );
}

/** Trả các loại CSKH/Sale khớp với ít nhất một định danh (loại, mã/tên chức vụ, mã/tên vai trò). */
export function classifyWorkEmployee(
  identifiers: Array<string | null | undefined>,
): WorkEmployeeType[] {
  const codes = identifiers.map(canonical);
  return [
    ...(codes.some((code) => CARE_CODES.has(code)) ? ['cskh' as const] : []),
    ...(codes.some((code) => SALE_CODES.has(code)) ? ['sale' as const] : []),
  ];
}
