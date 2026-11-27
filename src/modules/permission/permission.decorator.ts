import { applyDecorators, SetMetadata } from '@nestjs/common';

export const PERMISSION_KEY = 'crm_permission';
export const TEACHER_SELF_READ_KEY = 'crm_teacher_self_read';
export const PORTAL_SCOPED_READ_KEY = 'crm_portal_scoped_read';
export const OWN_RECORD_KEY = 'crm_own_record';
/** Truyền mảng để cho phép khi tài khoản có ít nhất một trong các quyền. */
export const Permission = (
  permission: string | string[],
  options: {
    teacherSelfRead?: boolean;
    /** GET danh sách cho giáo viên/học viên: engine lọc theo lớp của họ qua ResourcePolicy.scopeRead. */
    portalScoped?: boolean;
    /**
     * Sửa/xóa: người tạo bản ghi mặc định được thao tác dù thiếu quyền. Guard cho qua,
     * service bắt buộc gọi `assertCanMutateRecord` để chặn bản ghi của người khác.
     */
    ownRecord?: boolean;
  } = {},
) =>
  applyDecorators(
    SetMetadata(PERMISSION_KEY, permission),
    SetMetadata(TEACHER_SELF_READ_KEY, options.teacherSelfRead === true),
    SetMetadata(PORTAL_SCOPED_READ_KEY, options.portalScoped === true),
    SetMetadata(OWN_RECORD_KEY, options.ownRecord === true),
  );
