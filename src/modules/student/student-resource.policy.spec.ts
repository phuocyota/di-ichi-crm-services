import { ForbiddenException } from '@nestjs/common';
import { UserType } from 'src/common/enum/user-type.enum';
import { RoleEntity } from 'src/modules/role/role.entity';
import { StudentEntity } from 'src/modules/student/student.entity';
import { UserAccountEntity } from 'src/modules/user-account/user-account.entity';
import { UserRoleEntity } from 'src/modules/user-role/user-role.entity';
import { DataSource, EntityManager } from 'typeorm';
import { createResourceServices } from '../../../test/support/create-resource-services';

const adminId = '11111111-1111-4111-8111-111111111111';
const saleId = '22222222-2222-4222-8222-222222222222';
const branchId = '33333333-3333-4333-8333-333333333333';
const studentId = '44444444-4444-4444-8444-444444444444';
const admin = { userId: adminId, userType: UserType.ADMIN };
type Row = Record<string, unknown>;
function setup() {
  const student: Row = {
    id: studentId,
    name: 'Candidate',
    branchId,
    status: 'trial',
    createdBy: adminId,
    assignedSaleUserId: null,
  };
  const studentRepo = {
    create: (data: Row) => data,
    save: jest.fn((data: Row) => Promise.resolve({ ...data })),
    findOne: jest.fn().mockResolvedValue(student),
    exists: jest.fn().mockResolvedValue(true),
  };
  const userRepo = {
    create: (data: Row) => data,
    save: jest.fn((data: Row) =>
      Promise.resolve({ ...data, id: '55555555-5555-4555-8555-555555555555' }),
    ),
    createQueryBuilder: () => ({
      where: () => ({ getExists: () => Promise.resolve(false) }),
    }),
    findOne: jest.fn().mockResolvedValue({
      status: 'ACTIVE',
      staff: { branchId, status: 'active', type: 'KINH_DOANH' },
    }),
    exists: jest.fn().mockResolvedValue(true),
  };
  const manager = {
    getRepository: (entity: unknown) =>
      entity === StudentEntity
        ? studentRepo
        : entity === UserAccountEntity
          ? userRepo
          : entity === RoleEntity
            ? {
                findOneBy: jest.fn().mockResolvedValue(null),
                upsert: jest.fn(),
                findOneByOrFail: () =>
                  Promise.resolve({
                    id: '66666666-6666-4666-8666-666666666666',
                  }),
              }
            : {
                exists: jest.fn().mockResolvedValue(entity !== UserRoleEntity),
                save: jest.fn(),
              },
  } as unknown as EntityManager;
  const transaction = jest.fn(
    (callback: (value: EntityManager) => Promise<unknown>) => callback(manager),
  );
  return {
    student,
    studentRepo,
    transaction,
    service: createResourceServices({ transaction } as unknown as DataSource)
      .crm,
  };
}
describe('Student Sale persistence through CRM write path', () => {
  it('stores an admin-created student without a Sale by default', async () => {
    const { service, studentRepo } = setup();
    const saved = await service.create(
      'student',
      {
        code: 'HV1',
        name: 'Candidate',
        branchId,
        status: 'trial',
        email: 'candidate@example.test',
      },
      admin,
    );
    expect(saved.assignedSaleUserId).toBeNull();
    expect(saved.createdBy).toBe(adminId);
    expect(studentRepo.save).toHaveBeenCalled();
  });
  it('saves a selected Sale at creation time in the same transaction', async () => {
    const { service, transaction } = setup();
    const saved = await service.create(
      'student',
      {
        code: 'HV1',
        email: 'candidate@example.test',
        name: 'Candidate',
        branchId,
        status: 'trial',
        assignedSaleUserId: saleId,
      },
      admin,
    );
    expect(saved.assignedSaleUserId).toBe(saleId);
    expect(saved.createdBy).toBe(adminId);
    expect(transaction).toHaveBeenCalledTimes(1);
  });
  it('assigns, transfers and clears the Sale without changing the original creator', async () => {
    const { service } = setup();
    const assigned = await service.update(
      'student',
      studentId,
      { assignedSaleUserId: saleId },
      admin,
    );
    expect(assigned.assignedSaleUserId).toBe(saleId);
    expect(assigned.createdBy).toBe(adminId);
    expect(assigned.updatedBy).toBe(adminId);
    const cleared = await service.update(
      'student',
      studentId,
      { assignedSaleUserId: null },
      admin,
    );
    expect(cleared.assignedSaleUserId).toBeNull();
    expect(cleared.createdBy).toBe(adminId);
  });
  it('blocks non-admin reassignment before saving', async () => {
    const { service, studentRepo } = setup();
    await expect(
      service.update(
        'student',
        studentId,
        { assignedSaleUserId: saleId },
        { userId: saleId, userType: UserType.KINH_DOANH },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(studentRepo.save).not.toHaveBeenCalled();
  });
});
