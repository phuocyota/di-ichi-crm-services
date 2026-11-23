import { SetMetadata } from '@nestjs/common';

export const CROSS_BRANCH_SCOPE = 'crossBranchScope';

export type CrossBranchScopeOptions = {
  /**
   * Tên route param chứa chi nhánh đích, ví dụ `branchId`. Bỏ trống: tài khoản được cấp quyền chạy handler
   * ngoài phạm vi chi nhánh (như SUPER_ADMIN) — chỉ dùng cho handler đọc danh mục toàn hệ thống.
   */
  param?: string;
  /** Mã vai trò toàn cục được phép thao tác chi nhánh khác chi nhánh của tài khoản. */
  role: string;
  /** Quyền nghiệp vụ cho phép mở phạm vi đích trên handler này. */
  permission?: string;
};

/**
 * Cho phép tài khoản có vai trò toàn cục `role` chạy request trong phạm vi chi nhánh ở route param
 * `param` thay vì chi nhánh của JWT. `BranchScopeInterceptor` kiểm tra vai trò (ngoài RLS) trước khi
 * mở transaction và ghi nhận qua `BranchTransactionService.hasGrant`; người không có vai trò vẫn chạy
 * trong chi nhánh của mình.
 */
export const CrossBranchScope = (options: CrossBranchScopeOptions) =>
  SetMetadata(CROSS_BRANCH_SCOPE, options);
