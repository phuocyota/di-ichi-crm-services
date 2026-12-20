import { BadRequestException, HttpException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager } from 'typeorm';
import { BranchEntity } from 'src/modules/branch/branch.entity';
import { NotificationEntity } from 'src/modules/notification/notification.entity';
import { StudentGuardianEntity } from 'src/modules/student-guardian/student-guardian.entity';
import { StudentEntity } from 'src/modules/student/student.entity';
import { UserAccountEntity } from 'src/modules/user-account/user-account.entity';
import { PotentialCandidateService } from './potential-candidate.service';

const branchId = randomUUID();
const systemBranchId = randomUUID();
const dto = {
  branchId,
  studentName: ' Nguyễn Minh Anh ',
  parentName: 'Nguyễn Văn A',
  phone: '0912345678',
  programs: ['STEM: TH - THCS'],
};

function setup(
  branch: Partial<BranchEntity> | null = {
    id: branchId,
    code: 'BR-DL',
    status: 'active',
  },
  duplicate = false,
  accounts: unknown[] = [],
) {
  const saved: Record<string, unknown[]> = {
    student: [],
    guardian: [],
    notification: [],
  };
  const repo = (key: string) => ({
    create: (value: unknown) => value,
    save: jest.fn((value: Record<string, unknown>) => {
      saved[key].push(value);
      return Promise.resolve({ id: randomUUID(), ...value });
    }),
  });
  const studentRepo = repo('student');
  const guardianRepo = {
    ...repo('guardian'),
    createQueryBuilder: () => {
      const qb = {
        innerJoin: () => qb,
        where: () => qb,
        andWhere: () => qb,
        getExists: () => Promise.resolve(duplicate),
      };
      return qb;
    },
  };
  const manager = {
    query: jest.fn().mockResolvedValue([{ nextNumber: '42' }]),
    getRepository: (entity: unknown) => {
      if (entity === StudentEntity) return studentRepo;
      if (entity === StudentGuardianEntity) return guardianRepo;
      if (entity === UserAccountEntity)
        return { find: () => Promise.resolve(accounts) };
      if (entity === NotificationEntity) return repo('notification');
      throw new Error('unexpected repository');
    },
  } as unknown as EntityManager;
  const transaction = jest.fn((work: (m: EntityManager) => Promise<unknown>) =>
    work(manager),
  );
  const dataSource = {
    getRepository: (entity: unknown) => {
      if (entity !== BranchEntity) throw new Error('unexpected repository');
      return {
        findOne: ({ where }: { where: { code?: string } }) =>
          Promise.resolve(
            where.code === 'SYSTEM'
              ? { id: systemBranchId, code: 'SYSTEM', status: 'active' }
              : branch,
          ),
        find: () =>
          Promise.resolve([
            { id: 'a', name: 'Cơ sở Đà Lạt', code: 'BR-DL', status: 'active' },
            {
              id: 'b',
              name: 'Cơ sở Demo',
              code: 'DEMO-BR-001',
              status: 'active',
            },
            { id: 'c', name: 'Cơ sở cũ', code: 'OLD', status: 'inactive' },
            { id: 's', name: 'Hệ thống', code: 'SYSTEM', status: 'active' },
          ]),
      };
    },
    transaction,
  } as unknown as DataSource;
  return {
    service: new PotentialCandidateService(dataSource),
    saved,
    transaction,
  };
}

describe('Public registration', () => {
  it('lists only active, non-demo, non-system branches', async () => {
    const { service } = setup();
    await expect(service.getPublicRegistrationOptions()).resolves.toEqual({
      branches: [{ id: 'a', name: 'Cơ sở Đà Lạt' }],
    });
  });

  it('creates a Website trial candidate in the system branch, keeping the chosen branch as preference', async () => {
    const { service, saved } = setup();
    await expect(
      service.createPublicRegistration(dto, '1.1.1.1'),
    ).resolves.toEqual({ received: true });
    const [student] = saved.student as Array<Record<string, unknown>>;
    expect(student).toMatchObject({
      code: 'HV000042',
      branchId: systemBranchId,
      name: 'Nguyễn Minh Anh',
      status: 'trial',
      assignedSaleUserId: null,
    });
    expect(JSON.parse(student.note as string)).toMatchObject({
      source: 'Website',
      candidateStatus: 'Mới',
      programs: ['STEM: TH - THCS'],
      preferredBranchId: branchId,
    });
    expect(saved.guardian[0]).toMatchObject({
      name: 'Nguyễn Văn A',
      phone: '0912345678',
      isPrimary: true,
    });
  });

  it('rejects demo or inactive branches', async () => {
    for (const branch of [
      { id: branchId, code: 'DEMO-BR-001', status: 'active' },
      { id: branchId, code: 'SYSTEM', status: 'active' },
      { id: branchId, code: 'BR-X', status: 'inactive' },
      null,
    ]) {
      const { service } = setup(branch);
      await expect(
        service.createPublicRegistration(dto, randomUUID()),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it('silently drops honeypot and duplicate submissions', async () => {
    const bot = setup();
    await expect(
      bot.service.createPublicRegistration({ ...dto, website: 'x' }, '2.2.2.2'),
    ).resolves.toEqual({ received: true });
    expect(bot.transaction).not.toHaveBeenCalled();
    const dup = setup(undefined, true);
    await dup.service.createPublicRegistration(dto, '3.3.3.3');
    expect(dup.saved.student).toHaveLength(0);
  });

  it('notifies only super admins, never branch admins', async () => {
    const staff = (type: string) => ({
      id: randomUUID(),
      staff: { type, status: 'active', branchId },
    });
    const superAdmin = staff('SUPER_ADMIN');
    const { service, saved } = setup(undefined, false, [
      staff('ADMIN'),
      superAdmin,
    ]);
    await service.createPublicRegistration(dto, '6.6.6.6');
    expect(saved.notification).toEqual([
      [expect.objectContaining({ userId: superAdmin.id })],
    ]);
    const [rows] = saved.notification as Record<string, unknown>[][];
    expect(rows[0]).not.toHaveProperty('scopeBranchId');
  });

  it('limits submissions per IP', async () => {
    const { service } = setup();
    for (let i = 0; i < 5; i++)
      await service.createPublicRegistration(dto, '4.4.4.4');
    await expect(
      service.createPublicRegistration(dto, '4.4.4.4'),
    ).rejects.toBeInstanceOf(HttpException);
    await expect(
      service.createPublicRegistration(dto, '5.5.5.5'),
    ).resolves.toEqual({ received: true });
  });
});
