import { ConflictException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { ClassEntity } from 'src/modules/class/class.entity';
import { EnrollmentEntity } from 'src/modules/enrollment/enrollment.entity';
import { StudentStatusHistoryEntity } from 'src/modules/student-status-history/student-status-history.entity';
import { StudentEntity } from 'src/modules/student/student.entity';
import { UserAccountEntity } from 'src/modules/user-account/user-account.entity';
import { AccountProvisioningService } from 'src/modules/user-account/account-provisioning.service';
import { PotentialCandidateService } from './potential-candidate.service';

const branchId = randomUUID();
const saleId = randomUUID();
const dto = {
  classId: randomUUID(),
  enrolledAt: '2026-12-21',
  email: ' Be.An@Gmail.com ',
};

function setup({
  occupied = 3,
  classBranch = branchId,
}: { occupied?: number; classBranch?: string } = {}) {
  const student = {
    id: randomUUID(),
    code: 'HV000020',
    status: 'trial',
    branchId,
    assignedSaleUserId: saleId,
    createdBy: null,
  };
  const saved: Record<string, Array<Record<string, unknown>>> = {
    enrollment: [],
    student: [],
    history: [],
  };
  const repo = (key: string) => ({
    create: (value: unknown) => value,
    save: (value: Record<string, unknown>) => {
      saved[key].push({ ...value });
      return Promise.resolve({ id: randomUUID(), ...value });
    },
  });
  const manager = {
    query: () => Promise.resolve([{ branch_id: classBranch }]),
    getRepository: (entity: unknown) => {
      if (entity === StudentEntity)
        return { ...repo('student'), findOne: () => Promise.resolve(student) };
      if (entity === UserAccountEntity)
        return { existsBy: () => Promise.resolve(false) };
      if (entity === ClassEntity)
        return {
          findOne: () =>
            Promise.resolve({
              id: dto.classId,
              name: 'FF1',
              status: 'active',
              endDate: '2027-03-01',
              maxSize: 5,
            }),
        };
      if (entity === EnrollmentEntity)
        return {
          ...repo('enrollment'),
          countBy: () => Promise.resolve(occupied),
        };
      if (entity === StudentStatusHistoryEntity) return repo('history');
      throw new Error('unexpected repository');
    },
  } as unknown as EntityManager;
  const dataSource = {
    transaction: (work: (m: EntityManager) => Promise<unknown>) =>
      work(manager),
  } as unknown as DataSource;
  const accounts = new AccountProvisioningService();
  const createLinkedAccount = jest
    .spyOn(accounts, 'createLinkedAccount')
    .mockResolvedValue({ id: randomUUID() } as never);
  jest.spyOn(accounts, 'assertAccountEmailAvailable').mockResolvedValue();
  return {
    service: new PotentialCandidateService(dataSource, accounts),
    student,
    saved,
    createLinkedAccount,
  };
}

const sale = { userId: saleId, userType: UserType.KINH_DOANH } as JwtPayload;

describe('PotentialCandidateService.convertToStudent', () => {
  it('lets the lead owner Sale enroll the lead, activate it and create the account', async () => {
    const { service, student, saved, createLinkedAccount } = setup();
    await expect(
      service.convertToStudent(student.id, dto, sale),
    ).resolves.toMatchObject({
      status: 'active',
      email: 'be.an@gmail.com',
      className: 'FF1',
    });
    expect(saved.enrollment[0]).toMatchObject({
      studentId: student.id,
      classId: dto.classId,
      enrolledAt: '2026-12-21',
      status: 'active',
      isCurrent: true,
    });
    expect(saved.student[0]).toMatchObject({
      status: 'active',
      email: 'be.an@gmail.com',
      enrollmentDate: '2026-12-21',
      code: 'HV000020',
    });
    expect(saved.history[0]).toMatchObject({
      fromStatus: 'trial',
      toStatus: 'active',
    });
    expect(createLinkedAccount).toHaveBeenCalledWith(
      expect.anything(),
      { studentId: student.id },
      expect.objectContaining({ email: 'be.an@gmail.com' }),
      sale,
    );
  });

  it('allows branch admins but not other Sales or super admin', async () => {
    const admin = { userId: randomUUID(), userType: UserType.ADMIN };
    const ok = setup();
    await expect(
      ok.service.convertToStudent(ok.student.id, dto, admin as JwtPayload),
    ).resolves.toMatchObject({ status: 'active' });
    for (const user of [
      { userId: randomUUID(), userType: UserType.KINH_DOANH },
      { userId: randomUUID(), userType: UserType.SUPER_ADMIN },
    ]) {
      const { service, student, saved } = setup();
      await expect(
        service.convertToStudent(student.id, dto, user as JwtPayload),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(saved.enrollment).toHaveLength(0);
    }
  });

  it('rejects full classes and classes of another branch', async () => {
    for (const options of [{ occupied: 5 }, { classBranch: randomUUID() }]) {
      const { service, student, saved } = setup(options);
      await expect(
        service.convertToStudent(student.id, dto, sale),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(saved.student).toHaveLength(0);
    }
  });
});
