import { ForbiddenException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { hasRolePermission } from './role-permission.query';
import {
  assertCanMutateRecord,
  RECORD_MANAGE_OTHERS_PERMISSION,
} from './record-ownership';

jest.mock('./role-permission.query', () => ({
  hasRolePermission: jest.fn(),
}));

describe('assertCanMutateRecord', () => {
  const manager = {} as DataSource;
  const user = { userId: 'user-1', userType: UserType.KINH_DOANH };
  const permissions = ['thing.update'];
  const hasPermission = hasRolePermission as jest.MockedFunction<
    typeof hasRolePermission
  >;
  const grant = (...codes: string[]) =>
    hasPermission.mockImplementation((_m, _u, code) =>
      Promise.resolve(codes.includes(code)),
    );
  const run = (createdBy: string | null | undefined, allowOthers?: boolean) =>
    assertCanMutateRecord(manager, user, {
      createdBy,
      permissions,
      message: 'Không được phép',
      allowOthers,
    });

  beforeEach(() => {
    hasPermission.mockReset();
    grant();
  });

  it('người tạo mặc định được thao tác, không cần quyền nào', async () => {
    await expect(run('user-1')).resolves.toBeUndefined();
    expect(hasPermission).not.toHaveBeenCalled();
  });

  it('admin thao tác được bản ghi người khác', async () => {
    await expect(
      assertCanMutateRecord(
        manager,
        { userId: 'user-1', userType: UserType.ADMIN },
        { createdBy: 'other', permissions, message: 'x' },
      ),
    ).resolves.toBeUndefined();
    expect(hasPermission).not.toHaveBeenCalled();
  });

  it('bản ghi người khác: cần quyền endpoint và record.manageOthers', async () => {
    grant('thing.update', RECORD_MANAGE_OTHERS_PERMISSION);
    await expect(run('other')).resolves.toBeUndefined();
  });

  it('chỉ có quyền endpoint thì không thao tác được bản ghi người khác', async () => {
    grant('thing.update');
    await expect(run('other')).rejects.toThrow(ForbiddenException);
  });

  it('chỉ có record.manageOthers mà thiếu quyền endpoint thì bị từ chối', async () => {
    grant(RECORD_MANAGE_OTHERS_PERMISSION);
    await expect(run('other')).rejects.toThrow(ForbiddenException);
  });

  it('allowOthers thay cho record.manageOthers nhưng vẫn cần quyền endpoint', async () => {
    grant('thing.update');
    await expect(run('other', true)).resolves.toBeUndefined();
    grant();
    await expect(run('other', true)).rejects.toThrow(ForbiddenException);
  });

  it.each([null, undefined])(
    'từ chối khi bản ghi không có người tạo (%s)',
    async (createdBy) => {
      await expect(run(createdBy)).rejects.toThrow(
        new ForbiddenException('Không được phép'),
      );
    },
  );
});
