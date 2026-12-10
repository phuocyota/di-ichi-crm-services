import {
  describeOwner,
  identityConflict,
  type StaffIdentityOwner,
} from './staff-identity-owner';

const owner = (patch: Partial<StaffIdentityOwner>): StaffIdentityOwner => ({
  field: 'code',
  owner_kind: 'staff',
  owner_code: 'GVVT01',
  owner_name: 'Nguyễn Văn A',
  owner_type: 'TEACHER',
  owner_status: 'active',
  branch_name: 'Cơ sở Quận 1',
  deleted: false,
  ...patch,
});

describe('staff identity owner messages', () => {
  it('nêu tên, mã, loại, trạng thái và chi nhánh của người đang giữ mã', () => {
    expect(identityConflict([owner({})], 'GVVT01').message).toBe(
      'Mã nhân viên "GVVT01" đang được dùng bởi Nguyễn Văn A (mã GVVT01, Giáo viên, đang hoạt động) – Cơ sở Quận 1.',
    );
  });

  it('báo nhân sự đã nghỉ việc và email trùng tài khoản học viên', () => {
    const message = identityConflict(
      [
        owner({ owner_status: 'inactive' }),
        owner({
          field: 'email',
          owner_kind: 'student',
          owner_code: 'HV01',
          owner_name: 'Trần B',
          owner_type: null,
        }),
      ],
      'GVVT01',
      'a@b.vn',
    ).message;
    expect(message).toContain(
      '(mã GVVT01, Giáo viên, đã nghỉ việc / ngưng hoạt động) – Cơ sở Quận 1. Mã nhân viên không dùng lại, vui lòng đặt mã mới.',
    );
    expect(message).toContain(
      'Email "a@b.vn" đang được dùng bởi Trần B (mã HV01, Học viên, đang hoạt động)',
    );
  });

  it('tài khoản không gắn hồ sơ', () => {
    expect(
      describeOwner(
        owner({
          owner_kind: 'account',
          owner_code: null,
          owner_name: null,
          branch_name: null,
        }),
      ),
    ).toBe('Không rõ tên (Tài khoản hệ thống, đang hoạt động)');
  });
});
