import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { PermissionGuard } from './permission.guard';
import {
  OWN_RECORD_KEY,
  PERMISSION_KEY,
  TEACHER_SELF_READ_KEY,
} from './permission.decorator';
import { UserType } from 'src/common/enum/user-type.enum';

describe('PermissionGuard teacher assignment reads', () => {
  const staffId = '00000000-0000-4000-8000-000000000001';
  let permission: string | string[];
  let selfRead: boolean;
  let ownRecord: boolean;
  let guard: PermissionGuard;
  let findOneBy: jest.Mock;
  let getExists: jest.Mock;
  let getRepository: jest.Mock;

  const context = (
    query: object,
    userType = UserType.TEACHER,
    method = 'GET',
  ) =>
    ({
      getHandler: () => () => {},
      getClass: () => class {},
      switchToHttp: () => ({
        getRequest: () => ({
          user: { userId: 'user-1', userType },
          method,
          query,
        }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    permission = 'classStaff.read';
    selfRead = true;
    ownRecord = false;
    findOneBy = jest.fn().mockResolvedValue({ staffId });
    getExists = jest.fn().mockResolvedValue(false);
    const qb = {
      innerJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getExists,
    };
    getRepository = jest
      .fn()
      .mockReturnValue({ findOneBy, createQueryBuilder: () => qb });
    const reflector = {
      getAllAndOverride: (key: string) =>
        key === PERMISSION_KEY
          ? permission
          : key === OWN_RECORD_KEY
            ? ownRecord
            : key === TEACHER_SELF_READ_KEY && selfRead,
    } as unknown as Reflector;
    guard = new PermissionGuard(reflector, {
      getRepository,
    } as unknown as DataSource);
  });

  it('allows a teacher to read their own assignments without a CRM role permission', async () => {
    await expect(
      guard.canActivate(context({ staffId, role: 'teacher' })),
    ).resolves.toBe(true);
    expect(findOneBy).toHaveBeenCalledWith({ id: 'user-1' });
    expect(getExists).not.toHaveBeenCalled();
  });

  it.each([{}, { staffId: 'other' }, { staffId: ['other', staffId] }])(
    'rejects missing or foreign staff filters: %j',
    async (query) => {
      await expect(guard.canActivate(context(query))).rejects.toThrow(
        'Chỉ được xem phân công lớp của chính mình',
      );
    },
  );

  it('rejects accounts without a staff profile', async () => {
    findOneBy.mockResolvedValue({ staffId: null });
    await expect(guard.canActivate(context({ staffId }))).rejects.toThrow(
      'Chỉ được xem',
    );
  });

  it('preserves admin access', async () => {
    await expect(
      guard.canActivate(context({}, UserType.SUPER_ADMIN)),
    ).resolves.toBe(true);
    expect(getRepository).not.toHaveBeenCalled();
  });

  it('does not grant students, writes or other endpoints the self-read exception', async () => {
    await expect(
      guard.canActivate(context({ staffId }, UserType.STUDENT)),
    ).rejects.toThrow('Bạn không có quyền');
    await expect(
      guard.canActivate(context({ staffId }, UserType.TEACHER, 'POST')),
    ).rejects.toThrow('Bạn không có quyền');
    selfRead = false;
    await expect(guard.canActivate(context({ staffId }))).rejects.toThrow(
      'Bạn không có quyền',
    );
    selfRead = true;
    permission = 'class.read';
    await expect(guard.canActivate(context({ staffId }))).rejects.toThrow(
      'Bạn không có quyền',
    );
  });

  it('cho phép khi tài khoản có một trong các quyền được liệt kê', async () => {
    permission = ['student.create', 'potentialCandidate.create'];
    getExists.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await expect(
      guard.canActivate(context({}, UserType.KINH_DOANH, 'POST')),
    ).resolves.toBe(true);
    expect(getExists).toHaveBeenCalledTimes(2);
  });

  it('ownRecord: cho nhân viên thiếu quyền sửa/xóa đi tiếp để service kiểm tra người tạo', async () => {
    permission = 'candidateAppointment.update';
    ownRecord = true;
    await expect(
      guard.canActivate(context({}, UserType.KINH_DOANH, 'PATCH')),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(context({}, UserType.KINH_DOANH, 'DELETE')),
    ).resolves.toBe(true);
  });

  it('ownRecord: không áp cho GET/POST và học viên', async () => {
    permission = 'candidateAppointment.update';
    ownRecord = true;
    selfRead = false;
    for (const method of ['GET', 'POST']) {
      await expect(
        guard.canActivate(context({}, UserType.KINH_DOANH, method)),
      ).rejects.toThrow('Bạn không có quyền');
    }
    await expect(
      guard.canActivate(context({}, UserType.STUDENT, 'PATCH')),
    ).rejects.toThrow('Bạn không có quyền');
  });

  it('từ chối khi tài khoản không có quyền nào trong danh sách', async () => {
    permission = ['student.create', 'potentialCandidate.create'];
    await expect(
      guard.canActivate(context({}, UserType.KINH_DOANH, 'POST')),
    ).rejects.toThrow('Bạn không có quyền');
    expect(getExists).toHaveBeenCalledTimes(2);
  });
});
