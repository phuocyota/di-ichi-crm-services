import type { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
import { NotImplementedException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource, type EntityManager } from 'typeorm';
import { WorkShiftsService } from './work-shifts.service';
import { AccountProvisioningService } from '../user-account/account-provisioning.service';
import { BaseService } from 'src/common/sql/base.service';
import { UserType } from 'src/common/enum/user-type.enum';
import { WorkRosterService, emptyRoster } from './work-roster.service';
import type { StaffService } from '../staff/staff.service';
import type { DepartmentService } from '../department/department.service';
import { LocalFileStorageService } from 'src/common/services/local-file-storage.service';

it('keeps WorkRosterService a workflow-only BaseService and preserves roster/audit behavior', async () => {
  const service = new WorkRosterService();
  expect(service).toBeInstanceOf(BaseService);
  const dto = { assignments: [], attendance: [], preferences: [] };
  const user = {
    userId: randomUUID(),
    branchId: randomUUID(),
    userType: UserType.ADMIN,
  };
  const result = await service.prepare(
    {} as EntityManager,
    user,
    dto,
    emptyRoster(),
    [],
  );
  expect(result).toMatchObject(dto);
  expect(result.audit).toEqual([
    expect.objectContaining({
      actor: user.userId,
      action: 'Cập nhật phân lịch / chấm công',
    }),
  ]);
  // Inheritance must not wire the workflow to an arbitrary CRUD resource.
  expect(() => service.create({}, user)).toThrow(NotImplementedException);
});

it('keeps WorkShiftsService a workflow-only BaseService without changing authorization', async () => {
  // Không có vai trò nào cấp quyền ca làm: truy vấn quyền luôn trả false.
  const query = {
    innerJoin: () => query,
    where: () => query,
    andWhere: () => query,
    getExists: () => Promise.resolve(false),
  };
  const service = new WorkShiftsService(
    {
      getRepository: () => ({ createQueryBuilder: () => query }),
    } as unknown as DataSource,
    new WorkRosterService(),
    {
      hasGrant: () => false,
    } as unknown as BranchTransactionService,
    {} as StaffService,
    {} as DepartmentService,
    new AccountProvisioningService(),
    new LocalFileStorageService(),
  );
  expect(service).toBeInstanceOf(BaseService);
  const branchId = randomUUID();
  await expect(
    service.snapshot(
      { userId: randomUUID(), branchId, userType: UserType.TEACHER },
      branchId,
      {},
    ),
  ).rejects.toMatchObject({ status: 403 });
});
