/**
 * Email tài khoản là unique toàn hệ thống. Khi nhân sự nghỉ việc, tài khoản đã khóa được đổi sang
 * địa chỉ giữ chỗ không gửi được để trả email thật cho hồ sơ mới (người quay lại làm có hồ sơ + mã mới).
 * Email cũ được ghi vào audit_log bởi nơi gọi.
 */
export const retiredAccountEmail = (accountId: string) =>
  `retired+${accountId}@invalid.local`;

export const isRetiredAccountEmail = (email: string | null | undefined) =>
  typeof email === 'string' && /^retired\+[^@]+@invalid\.local$/i.test(email);
