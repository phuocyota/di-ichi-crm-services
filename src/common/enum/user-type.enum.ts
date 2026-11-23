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
}
