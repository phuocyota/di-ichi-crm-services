import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { NotificationEntity } from 'src/modules/notification/notification.entity';
import { StudentGuardianEntity } from 'src/modules/student-guardian/student-guardian.entity';
import { StudentEntity } from 'src/modules/student/student.entity';
import { UserRoleEntity } from 'src/modules/user-role/user-role.entity';
import { UserAccountEntity } from 'src/modules/user-account/user-account.entity';
import { SortOrder } from './dto/get-potential-candidate.dto';
import { PotentialCandidateService } from './potential-candidate.service';
import { hasRolePermission } from 'src/modules/permission/role-permission.query';

jest.mock('src/modules/permission/role-permission.query', () => ({
  hasRolePermission: jest.fn().mockResolvedValue(false),
}));

describe('PotentialCandidateService', () => {
  const userId = randomUUID();
  const branchId = randomUUID();
  const studentId = randomUUID();
  const user = { userId, userType: UserType.KINH_DOANH };

  it('returns overview counts scoped to the current sale', async () => {
    const queryBuilder = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({
        lead: '2',
        studying: '3',
        reserved: '1',
        stopped: '4',
      }),
    };
    const dataSource = {
      getRepository: jest.fn().mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
      }),
    } as unknown as DataSource;
    const service = new PotentialCandidateService(dataSource);

    await expect(service.getSummary(user)).resolves.toEqual({
      lead: 2,
      studying: 3,
      reserved: 1,
      stopped: 4,
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      '(student.assignedSaleUserId = :saleUserId OR student.createdBy = :saleUserId)',
      { saleUserId: userId },
    );
  });

  it('returns all overview counts for admin', async () => {
    const queryBuilder = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue(undefined),
    };
    const dataSource = {
      getRepository: jest.fn().mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
      }),
    } as unknown as DataSource;
    const service = new PotentialCandidateService(dataSource);

    await expect(
      service.getSummary({ userId, userType: UserType.ADMIN }),
    ).resolves.toEqual({ lead: 0, studying: 0, reserved: 0, stopped: 0 });
    expect(queryBuilder.andWhere).not.toHaveBeenCalled();
  });

  it('lists trial students with pagination and sorting', async () => {
    const records = [
      {
        id: studentId,
        status: 'trial',
        assignedSaleUserId: userId,
        guardians: [],
      },
    ];
    const queryBuilder = {
      leftJoinAndMapMany: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([records, 21]),
    };
    const getRepository = jest.fn().mockReturnValue({
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
    });
    const dataSource = {
      getRepository,
    } as unknown as DataSource;
    const service = new PotentialCandidateService(dataSource);

    const result = await service.findAll(
      {
        page: 2,
        pageSize: 20,
        sortBy: 'createdAt',
        sortOrder: SortOrder.DESC,
      },
      user,
    );

    expect(getRepository).toHaveBeenCalledWith(StudentEntity);
    expect(queryBuilder.where).toHaveBeenCalledWith(
      'candidate.status = :status',
      { status: 'trial' },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      '(candidate.assignedSaleUserId = :saleUserId OR candidate.createdBy = :saleUserId)',
      { saleUserId: userId },
    );
    expect(queryBuilder.orderBy).toHaveBeenCalledWith(
      'candidate.createdAt',
      'DESC',
    );
    expect(queryBuilder.skip).toHaveBeenCalledWith(20);
    expect(queryBuilder.take).toHaveBeenCalledWith(20);
    expect(result).toEqual({ page: 2, size: 20, total: 21, data: records });
  });

  it('does not filter candidates by creator for admin', async () => {
    const queryBuilder = {
      leftJoinAndMapMany: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    const dataSource = {
      getRepository: jest.fn().mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
      }),
    } as unknown as DataSource;
    const service = new PotentialCandidateService(dataSource);

    await service.findAll(
      {
        page: 1,
        pageSize: 20,
        sortBy: 'createdAt',
        sortOrder: SortOrder.DESC,
      },
      { userId, userType: UserType.ADMIN },
    );

    expect(queryBuilder.andWhere).toHaveBeenCalledTimes(1);
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'candidate.deletedAt IS NULL',
    );
  });

  it('returns candidate options scoped to the employee branch', async () => {
    const queryBuilder = {
      leftJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([
        {
          id: studentId,
          name: 'Nguyễn Minh Anh',
          note: JSON.stringify({
            customerId: 'KH-1024',
            candidateStatus: 'Mới',
          }),
          parentPhone: '0901234567',
        },
      ]),
    };
    const dataSource = {
      getRepository: jest.fn((entity: unknown) => {
        if (entity === UserAccountEntity) {
          return {
            findOne: jest.fn().mockResolvedValue({
              status: 'ACTIVE',
              staff: { branchId, type: 'KINH_DOANH', status: 'active' },
            }),
          };
        }
        return { createQueryBuilder: jest.fn().mockReturnValue(queryBuilder) };
      }),
    } as unknown as DataSource;
    const service = new PotentialCandidateService(dataSource);

    const result = await service.getOptions(
      { branchId, q: 'Minh Anh', limit: 100 },
      user,
    );

    expect(result).toEqual([
      {
        id: studentId,
        name: 'Nguyễn Minh Anh',
        parentPhone: '0901234567',
        customerId: 'KH-1024',
        status: 'Mới',
      },
    ]);
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      '(candidate.assignedSaleUserId = :saleUserId OR candidate.createdBy = :saleUserId)',
      { saleUserId: userId },
    );
  });

  it('updates candidate and guardians in one transaction', async () => {
    // Sale phụ trách (không phải người tạo) có quyền sửa lead.
    (hasRolePermission as jest.Mock).mockResolvedValueOnce(true);
    const student = {
      id: studentId,
      name: 'Candidate',
      gender: 'Nam',
      status: 'trial',
      assignedSaleUserId: userId,
      birthDateEstimated: false,
    } as StudentEntity;
    const existingGuardian = {
      studentId,
      name: 'Old name',
      phone: '0900000000',
      relationship: 'mother',
      isPrimary: true,
    } as StudentGuardianEntity;
    const studentRepo = {
      findOne: jest.fn().mockResolvedValue(student),
      save: jest.fn((value: StudentEntity) => Promise.resolve(value)),
    };
    const guardianRepo = {
      find: jest.fn().mockResolvedValue([existingGuardian]),
      delete: jest.fn().mockResolvedValue(undefined),
      create: jest.fn((value: object) => value),
      save: jest.fn((value: object[]) => Promise.resolve(value)),
    };
    const manager = {
      getRepository: jest.fn((entity: unknown) =>
        entity === StudentEntity ? studentRepo : guardianRepo,
      ),
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn((callback: (value: EntityManager) => unknown) =>
        callback(manager),
      ),
    } as unknown as DataSource;
    const service = new PotentialCandidateService(dataSource);

    const result = await service.update(
      studentId,
      { motherName: 'New name', note: 'Updated' },
      user,
    );

    expect(studentRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ note: 'Updated', updatedBy: userId }),
    );
    expect(guardianRepo.delete).toHaveBeenCalledWith({ studentId });
    expect(guardianRepo.save).toHaveBeenCalledWith([
      expect.objectContaining({
        name: 'New name',
        phone: '0900000000',
        relationship: 'mother',
        isPrimary: true,
      }),
    ]);
    expect(result.guardians).toHaveLength(1);
  });

  it('soft deletes only a trial candidate', async () => {
    const student = {
      id: studentId,
      status: 'trial',
      assignedSaleUserId: userId,
      createdBy: userId,
      deletedAt: null,
    } as StudentEntity;
    const studentRepo = {
      findOne: jest.fn().mockResolvedValue(student),
      save: jest.fn((value: StudentEntity) => Promise.resolve(value)),
    };
    const guardianRepo = { find: jest.fn().mockResolvedValue([]) };
    const manager = {
      getRepository: jest.fn((entity: unknown) =>
        entity === StudentEntity ? studentRepo : guardianRepo,
      ),
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn((callback: (value: EntityManager) => unknown) =>
        callback(manager),
      ),
    } as unknown as DataSource;
    const service = new PotentialCandidateService(dataSource);

    await service.remove(studentId, user);

    expect(student.deletedAt).toBeInstanceOf(Date);
    expect(student.updatedBy).toBe(userId);
    expect(studentRepo.save).toHaveBeenCalledWith(student);
  });

  const updateService = (student: object) => {
    const studentRepo = {
      findOne: jest.fn().mockResolvedValue(student),
      save: jest.fn((value: object) => Promise.resolve(value)),
    };
    const guardianRepo = { find: jest.fn().mockResolvedValue([]) };
    const manager = {
      getRepository: jest.fn((entity: unknown) =>
        entity === StudentEntity ? studentRepo : guardianRepo,
      ),
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn((callback: (value: EntityManager) => unknown) =>
        callback(manager),
      ),
    } as unknown as DataSource;
    return { service: new PotentialCandidateService(dataSource), studentRepo };
  };

  it('người tạo mặc định sửa được lead của mình dù không có quyền sửa', async () => {
    const { service, studentRepo } = updateService({
      id: studentId,
      status: 'trial',
      assignedSaleUserId: null,
      createdBy: userId,
      deletedAt: null,
    });
    await service.update(studentId, { school: 'THCS A' }, user);
    expect(studentRepo.save).toHaveBeenCalled();
  });

  it('Sale phụ trách không phải người tạo cần quyền sửa lead', async () => {
    const { service, studentRepo } = updateService({
      id: studentId,
      status: 'trial',
      assignedSaleUserId: userId,
      createdBy: randomUUID(),
      deletedAt: null,
    });
    await expect(
      service.update(studentId, { school: 'THCS A' }, user),
    ).rejects.toThrow('Ứng viên không thuộc Sale đang đăng nhập.');
    expect(studentRepo.save).not.toHaveBeenCalled();
  });

  it('từ chối xóa lead khi không phải người tạo', async () => {
    const student = {
      id: studentId,
      status: 'trial',
      assignedSaleUserId: userId,
      createdBy: randomUUID(),
      deletedAt: null,
    } as StudentEntity;
    const studentRepo = {
      findOne: jest.fn().mockResolvedValue(student),
      save: jest.fn(),
    };
    const manager = {
      getRepository: jest.fn().mockReturnValue(studentRepo),
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn((callback: (value: EntityManager) => unknown) =>
        callback(manager),
      ),
    } as unknown as DataSource;
    const service = new PotentialCandidateService(dataSource);

    await expect(service.remove(studentId, user)).rejects.toThrow(
      'Chỉ người tạo ứng viên hoặc admin được xóa ứng viên này.',
    );
    expect(studentRepo.save).not.toHaveBeenCalled();
  });

  const createManager = (branchAccounts: object[] = []) => {
    const userRepo = {
      findOne: jest.fn().mockResolvedValue({
        status: 'ACTIVE',
        staff: {
          branchId,
          name: 'Sale Một',
          type: 'KINH_DOANH',
          status: 'active',
        },
      }),
      find: jest.fn().mockResolvedValue(branchAccounts),
    };
    const notificationRepo = {
      create: jest.fn((value: object) => value),
      save: jest.fn((value: object[]) => Promise.resolve(value)),
    };
    const studentRepo = {
      create: jest.fn((value: object) => value),
      save: jest.fn((value: object) =>
        Promise.resolve({ id: studentId, ...value }),
      ),
    };
    const guardianRepo = {
      create: jest.fn((value: object) => value),
      save: jest.fn((value: object[]) => Promise.resolve(value)),
    };
    const manager = {
      query: jest.fn().mockResolvedValue([{ nextNumber: '12' }]),
      getRepository: jest.fn((entity: unknown) => {
        if (entity === UserAccountEntity) return userRepo;
        if (entity === UserRoleEntity)
          return { exists: jest.fn().mockResolvedValue(false) };
        if (entity === StudentEntity) return studentRepo;
        if (entity === StudentGuardianEntity) return guardianRepo;
        if (entity === NotificationEntity) return notificationRepo;
        throw new Error('Unexpected repository');
      }),
    } as unknown as EntityManager;
    return { manager, userRepo, studentRepo, guardianRepo, notificationRepo };
  };

  const candidateDto = {
    name: 'Nguyễn Minh Anh',
    gender: 'Nữ',
    motherName: 'Trần Thị B',
    motherPhone: '0912345678',
  };
  const runCreate = async (context: ReturnType<typeof createManager>) => {
    const dataSource = {
      transaction: jest.fn((callback: (manager: EntityManager) => unknown) =>
        callback(context.manager),
      ),
    } as unknown as DataSource;
    await new PotentialCandidateService(dataSource).create(candidateDto, user);
  };

  it('gửi thông báo ứng viên mới cho admin đang hoạt động của chi nhánh', async () => {
    const adminId = randomUUID();
    const staff = (type: string, status = 'active') => ({
      branchId,
      type,
      status,
    });
    const context = createManager([
      { id: adminId, staff: staff(' admin ') },
      { id: randomUUID(), staff: staff('KINH_DOANH') },
      { id: randomUUID(), staff: staff('ADMIN', 'inactive') },
      { id: userId, staff: staff('ADMIN') },
    ]);

    await runCreate(context);

    const [query] = context.userRepo.find.mock.calls[0] as [
      { where: { status: string; staff: { branchId: string } } },
    ];
    expect(query.where.status).toBe('ACTIVE');
    expect(query.where.staff.branchId).toBe(branchId);
    expect(context.notificationRepo.save).toHaveBeenCalledWith([
      expect.objectContaining({
        userId: adminId,
        scopeBranchId: branchId,
        type: 'candidate',
        title: 'Ứng viên tiềm năng mới',
        content: 'Sale Một vừa thêm ứng viên Nguyễn Minh Anh (HV000012).',
        targetPath: '/students?search=HV000012',
        createdBy: userId,
      }),
    ]);
  });

  it('không tạo thông báo khi chi nhánh chưa có admin', async () => {
    const context = createManager([
      { id: randomUUID(), staff: { branchId, type: 'CSKH', status: 'active' } },
    ]);

    await runCreate(context);

    expect(context.notificationRepo.save).not.toHaveBeenCalled();
  });

  it('tạo student và guardians trong cùng transaction', async () => {
    const context = createManager();
    const dataSource = {
      transaction: jest.fn((callback: (manager: EntityManager) => unknown) =>
        callback(context.manager),
      ),
    } as unknown as DataSource;
    const service = new PotentialCandidateService(dataSource);

    const result = await service.create(
      {
        name: 'Nguyễn Minh Anh',
        gender: 'Nữ',
        birthYear: 2012,
        school: 'THCS Nguyễn Du',
        fatherName: 'Nguyễn Văn A',
        fatherPhone: '0901234567',
        motherName: 'Trần Thị B',
        motherPhone: '0912345678',
        primaryGuardian: 'mother',
      },
      user,
    );

    expect(context.studentRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'HV000012',
        branchId,
        birthDate: '2012-01-01',
        birthDateEstimated: true,
        status: 'trial',
        assignedSaleUserId: userId,
      }),
    );
    expect(context.guardianRepo.save).toHaveBeenCalledWith([
      expect.objectContaining({ relationship: 'father', isPrimary: false }),
      expect.objectContaining({ relationship: 'mother', isPrimary: true }),
    ]);
    expect(result.guardians).toHaveLength(2);
  });

  it('từ chối birthYear không khớp birthDate', async () => {
    const transaction = jest.fn();
    const dataSource = { transaction } as unknown as DataSource;
    const service = new PotentialCandidateService(dataSource);

    await expect(
      service.create(
        {
          name: 'Nguyễn Minh Anh',
          gender: 'Nữ',
          birthDate: '2012-05-18',
          birthYear: 2013,
          motherName: 'Trần Thị B',
          motherPhone: '0912345678',
        },
        user,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('retry toàn bộ transaction khi mã student bị trùng', async () => {
    const context = createManager();
    const duplicate = new QueryFailedError(
      '',
      [],
      Object.assign(new Error('duplicate'), { code: '23505' }),
    );
    const transaction = jest
      .fn()
      .mockRejectedValueOnce(duplicate)
      .mockImplementation((callback: (manager: EntityManager) => unknown) =>
        callback(context.manager),
      );
    const dataSource = { transaction } as unknown as DataSource;
    const service = new PotentialCandidateService(dataSource);

    await service.create(
      {
        name: 'Nguyễn Minh Anh',
        gender: 'Nữ',
        motherName: 'Trần Thị B',
        motherPhone: '0912345678',
      },
      user,
    );

    expect(transaction).toHaveBeenCalledTimes(2);
  });

  describe('findOne', () => {
    const makeService = (student: unknown, guardians: unknown[] = []) => {
      const findGuardians = jest.fn().mockResolvedValue(guardians);
      const dataSource = {
        getRepository: jest.fn((entity: unknown) =>
          entity === StudentGuardianEntity
            ? { find: findGuardians }
            : { findOne: jest.fn().mockResolvedValue(student) },
        ),
      } as unknown as DataSource;
      return {
        service: new PotentialCandidateService(dataSource),
        findGuardians,
      };
    };

    it('trả chi tiết kèm người giám hộ cho Sale phụ trách', async () => {
      const guardian = { id: randomUUID(), studentId, isPrimary: true };
      const { service, findGuardians } = makeService(
        { id: studentId, status: 'trial', assignedSaleUserId: userId },
        [guardian],
      );
      await expect(service.findOne(studentId, user)).resolves.toEqual({
        id: studentId,
        status: 'trial',
        assignedSaleUserId: userId,
        guardians: [guardian],
      });
      expect(findGuardians).toHaveBeenCalledWith({ where: { studentId } });
    });

    it('cho admin xem ứng viên của Sale khác', async () => {
      const { service } = makeService({
        id: studentId,
        status: 'trial',
        assignedSaleUserId: randomUUID(),
      });
      await expect(
        service.findOne(studentId, { userId, userType: UserType.ADMIN }),
      ).resolves.toMatchObject({ id: studentId, guardians: [] });
    });

    it('từ chối Sale không phụ trách ứng viên', async () => {
      const { service } = makeService({
        id: studentId,
        status: 'trial',
        assignedSaleUserId: randomUUID(),
      });
      await expect(service.findOne(studentId, user)).rejects.toThrow(
        'Ứng viên không thuộc Sale đang đăng nhập.',
      );
    });

    it('trả 404 khi không có ứng viên', async () => {
      const { service } = makeService(null);
      await expect(service.findOne(studentId, user)).rejects.toThrow(
        'Ứng viên tiềm năng không tồn tại.',
      );
    });
  });
});
