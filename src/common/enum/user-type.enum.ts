export enum UserType {
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
  TEACHER = 'TEACHER',
  STUDENT = 'STUDENT',
  KINH_DOANH = 'KINH_DOANH',
  CSKH = 'CSKH',
  SALE = 'SALE',
  /** Tài khoản phân lịch HRM toàn hệ thống: chỉ có `user`, không gắn nhân sự/chi nhánh. */
  SUPER_HRM = 'SUPER_HRM',
  /**
   * Nhân sự HRM của một chi nhánh (loại nhân sự `HRM`, bắt buộc có vai trò `hr_scheduler`).
   * Chỉ dùng được route phân lịch của ứng dụng HRM, luôn trong chi nhánh của tài khoản; không chấm công.
   */
  HRM = 'HRM',
}
