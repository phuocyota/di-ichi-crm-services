import { randomUUID } from 'crypto';
import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { CRM_ENTITIES, CRM_ENTITY_MAP } from '../modules/entities';
import { CrmService } from './crm.service';
import { CrmSeedService } from './crm-seed.service';
import { AuthService } from '../modules/auth/auth.service';
import { compare } from 'bcryptjs';
import { sanitizeData } from 'src/common/utils/sanitize-data.util';

describe('CrmService integration', () => {
  let dataSource: DataSource;
  let service: CrmService;
  const user = { userId: randomUUID(), userType: UserType.ADMIN };

  beforeAll(async () => {
    const database = newDb({ autoCreateForeignKeyIndices: true });
    database.public.registerFunction({
      name: 'current_database',
      implementation: () => 'di_ichi_crm_test',
    });
    database.public.registerFunction({
      name: 'version',
      implementation: () => 'PostgreSQL 16',
    });
    database.public.registerFunction({
      name: 'uuid_generate_v4',
      returns: 'uuid',
      impure: true,
      implementation: randomUUID,
    });
    database.public.registerFunction({
      name: 'quote_ident',
      args: [DataType.text],
      returns: DataType.text,
      implementation: (value: string) => value,
    });
    database.public.registerFunction({
      name: 'obj_description',
      args: [DataType.regclass, DataType.text],
      returns: DataType.text,
      implementation: () => null,
    });
    dataSource = database.adapters.createTypeormDataSource({
      type: 'postgres',
      entities: CRM_ENTITIES,
      synchronize: true,
    }) as DataSource;
    await dataSource.initialize();
    service = new CrmService(dataSource);
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  it('thực hiện CRUD, search và xóa cascade', async () => {
    const branch = await service.create(
      'branch',
      { code: 'CN-HN', name: 'Cơ sở Hà Nội', status: 'active' },
      user,
    );
    const branchId = String(branch.id);
    await service.create(
      'room',
      {
        branchId,
        code: 'P-01',
        name: 'Phòng 01',
        capacity: 20,
        status: 'active',
      },
      user,
    );

    const page = await service.findAll('branch', {
      page: 1,
      size: 10,
      search: 'Hà Nội',
    });
    expect(page.total).toBe(1);
    expect((page.data[0] as { code: string }).code).toBe('CN-HN');

    const updated = await service.update(
      'branch',
      branchId,
      { name: 'Cơ sở Hà Nội mới' },
      user,
    );
    expect(updated.name).toBe('Cơ sở Hà Nội mới');

    await service.remove('branch', branchId);
    expect(await dataSource.getRepository(CRM_ENTITY_MAP.room).count()).toBe(0);
  });

  it('băm mật khẩu và không trả hash trong response', async () => {
    const account = await service.create(
      'userAccount',
      {
        email: 'admin@example.com',
        password: 'StrongPassword123',
        status: 'ACTIVE',
      },
      user,
    );
    expect(account).not.toHaveProperty('passwordHash');
    const stored = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .createQueryBuilder('userAccount')
      .addSelect('userAccount.passwordHash')
      .where('userAccount.id = :id', { id: account.id })
      .getOneOrFail();
    expect(String(stored.passwordHash)).toMatch(/^\$2/);
  });

  it('rejects a blank student email before creating any records', async () => {
    const branch = await service.create(
      'branch',
      { code: 'CN-EMAIL', name: 'Email test branch', status: 'active' },
      user,
    );
    await expect(
      service.create(
        'student',
        {
          code: 'HV-NO-EMAIL',
          branchId: branch.id,
          name: 'Student without email',
          status: 'active',
          email: '',
          gender: undefined,
        },
        user,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('seed đầy đủ role và permission theo resource.action', async () => {
    await new CrmSeedService(dataSource).onApplicationBootstrap();
    expect(await dataSource.getRepository(CRM_ENTITY_MAP.role).count()).toBe(1);
    expect(
      await dataSource.getRepository(CRM_ENTITY_MAP.permission).count(),
    ).toBe(200);
    expect(
      await dataSource.getRepository(CRM_ENTITY_MAP.rolePermission).count(),
    ).toBe(200);
  });

  it('creates an active linked student account, assigns the student role and supports password changes', async () => {
    const branch = await service.create(
      'branch',
      { code: 'CN-LOGIN', name: 'Login branch', status: 'active' },
      user,
    );
    const student = await service.create(
      'student',
      {
        code: 'HV-LOGIN',
        branchId: branch.id,
        name: 'Login student',
        email: '  Student.Login@Example.com  ',
        status: 'active',
      },
      user,
    );
    expect(student.email).toBe('student.login@example.com');
    expect(student).not.toHaveProperty('passwordHash');
    const account = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .createQueryBuilder('account')
      .addSelect('account.passwordHash')
      .where('account.studentId = :id', { id: student.id })
      .getOneOrFail();
    expect(account.email).toBe(student.email);
    expect(account.status).toBe('ACTIVE');
    expect(await compare('123456', account.passwordHash)).toBe(true);
    const role = await dataSource
      .getRepository(CRM_ENTITY_MAP.role)
      .findOneByOrFail({ code: 'student' });
    expect(
      await dataSource
        .getRepository(CRM_ENTITY_MAP.userRole)
        .countBy({ userId: account.id, roleId: role.id }),
    ).toBe(1);
    const auth = new AuthService(
      dataSource.getRepository(CRM_ENTITY_MAP.userAccount),
      dataSource.getRepository(CRM_ENTITY_MAP.userRole),
    );
    const previousSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'student-provisioning-test';
    try {
      expect(
        (await auth.studentLogin({ email: account.email, password: '123456' }))
          .userType,
      ).toBe(UserType.STUDENT);
      const identity = { userId: account.id, userType: UserType.STUDENT };
      await expect(
        auth.changeStudentPassword(identity, {
          currentPassword: 'wrong',
          newPassword: 'NewPassword2026!',
        }),
      ).rejects.toMatchObject({ status: 401 });
      await expect(
        auth.changeStudentPassword(user, {
          currentPassword: '123456',
          newPassword: 'NewPassword2026!',
        }),
      ).rejects.toMatchObject({ status: 403 });
      expect(
        await auth.changeStudentPassword(identity, {
          currentPassword: '123456',
          newPassword: 'NewPassword2026!',
        }),
      ).toEqual({ changed: true });
      await expect(
        auth.studentLogin({ email: account.email, password: '123456' }),
      ).rejects.toMatchObject({ status: 401 });
      expect(
        (
          await auth.studentLogin({
            email: account.email,
            password: 'NewPassword2026!',
          })
        ).userId,
      ).toBe(account.id);
      const redacted = sanitizeData({
        currentPassword: '123456',
        newPassword: 'NewPassword2026!',
      });
      expect(redacted).toEqual({
        currentPassword: '***HIDDEN***',
        newPassword: '***HIDDEN***',
      });
    } finally {
      if (previousSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = previousSecret;
    }
  });

  it('rejects duplicate account email without creating an extra student, and synchronizes email edits', async () => {
    const student = await dataSource
      .getRepository(CRM_ENTITY_MAP.student)
      .findOneByOrFail({ code: 'HV-LOGIN' });
    const before = await dataSource
      .getRepository(CRM_ENTITY_MAP.student)
      .count();
    await expect(
      service.create(
        'student',
        {
          code: 'HV-DUPLICATE',
          branchId: student.branchId,
          name: 'Duplicate',
          email: 'STUDENT.LOGIN@EXAMPLE.COM',
          status: 'active',
        },
        user,
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(await dataSource.getRepository(CRM_ENTITY_MAP.student).count()).toBe(
      before,
    );
    await service.update(
      'student',
      student.id,
      { email: '  Updated.Login@Example.com  ' },
      user,
    );
    expect(
      (
        await dataSource
          .getRepository(CRM_ENTITY_MAP.userAccount)
          .findOneByOrFail({ studentId: student.id })
      ).email,
    ).toBe('updated.login@example.com');
    expect(
      (
        await dataSource
          .getRepository(CRM_ENTITY_MAP.student)
          .findOneByOrFail({ id: student.id })
      ).email,
    ).toBe('updated.login@example.com');
    await expect(
      service.update('student', student.id, { email: '' }, user),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('tự tính lại công nợ khi thanh toán, hoàn tiền và áp ưu đãi', async () => {
    const branch = await service.create(
      'branch',
      { code: 'CN-TC', name: 'Cơ sở tài chính', status: 'active' },
      user,
    );
    const course = await service.create(
      'course',
      {
        code: 'KH-TC',
        name: 'Khóa tài chính',
        defaultTuitionFee: 1000,
        status: 'active',
      },
      user,
    );
    const student = await service.create(
      'student',
      {
        code: 'HV-TC',
        branchId: branch.id,
        name: 'Học viên tài chính',
        email: 'finance.student@example.test',
        status: 'active',
      },
      user,
    );
    const teacher = await service.create(
      'staff',
      {
        code: 'NV-TC',
        branchId: branch.id,
        name: 'Giáo viên tài chính',
        type: 'teacher',
        status: 'active',
      },
      user,
    );
    const classroom = await service.create(
      'class',
      {
        code: 'LOP-TC',
        courseId: course.id,
        name: 'Lớp tài chính',
        maxSize: 20,
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        status: 'active',
      },
      user,
    );
    await service.create(
      'classStaff',
      {
        classId: classroom.id,
        staffId: teacher.id,
        role: 'teacher',
      },
      user,
    );
    const transaction = await service.create(
      'financeTransaction',
      {
        code: 'GD-TC',
        studentId: student.id,
        classId: classroom.id,
        branchId: branch.id,
        tuitionFee: 1000,
        status: 'debt',
        dueDate: '2026-12-31',
      },
      user,
    );
    const payment = await service.create(
      'payment',
      {
        transactionId: transaction.id,
        amount: 400,
        method: 'cash',
        paidAt: '2026-08-03',
        status: 'successful',
      },
      user,
    );
    await service.create(
      'refund',
      {
        transactionId: transaction.id,
        paymentId: payment.id,
        amount: 100,
        method: 'cash',
        reason: 'Hoàn tiền kiểm thử',
        status: 'completed',
      },
      user,
    );
    const promotion = await service.create(
      'promotion',
      {
        code: 'KM-TC',
        name: 'Khuyến mãi kiểm thử',
        discountType: 'fixed',
        discountValue: 100,
        validFrom: '2026-01-01',
        validTo: '2026-12-31',
        status: 'active',
      },
      user,
    );
    await service.create(
      'transactionPromotion',
      {
        transactionId: transaction.id,
        promotionId: promotion.id,
        appliedAmount: 100,
      },
      user,
    );

    const result = await service.findOne(
      'financeTransaction',
      String(transaction.id),
    );
    expect(Number(result.payableAmount)).toBe(900);
    expect(Number(result.paidAmount)).toBe(400);
    expect(Number(result.refundedAmount)).toBe(100);
    expect(Number(result.debtAmount)).toBe(600);
    expect(result.status).toBe('partial');
  });
});
