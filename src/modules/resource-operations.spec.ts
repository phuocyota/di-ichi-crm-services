import { createResourceServices } from '../../test/support/create-resource-services';
import { randomUUID } from 'crypto';
import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { CRM_ENTITIES, CRM_ENTITY_MAP } from './entities';
import { CrmService } from '../crm/crm.service';
import { SHIFT_REPORT_PERMISSIONS } from './shift-report/shift-report.permissions';
import { POTENTIAL_CANDIDATE_PERMISSIONS } from './potential-candidate/potential-candidate.permissions';
import { RECORD_PERMISSIONS } from './permission/record-ownership';
import {
  HR_SCHEDULER_ROLE,
  SUPER_HRM_ROLE,
  WORK_SHIFT_EMPLOYEE_ROLE,
  WORK_SHIFT_PERMISSIONS,
} from './work-shifts/work-shift.permissions';
import { CRM_RESOURCES } from './resource-definitions';
import { PermissionSeedService } from './permission/permission-seed.service';
import { AuthService } from './auth/auth.service';
import { compare } from 'bcryptjs';
import { sanitizeData } from 'src/common/utils/sanitize-data.util';
import * as jwt from 'jsonwebtoken';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { AuthGuard } from 'src/common/guard/auth.guard';
import { StudentService } from './student/student.service';
import { StudentStatus } from 'src/common/enum/student-status.enum';

const requestContext = (token: string) =>
  ({
    getHandler: () => function route() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({
      getRequest: () => ({ headers: { authorization: `Bearer ${token}` } }),
    }),
  }) as unknown as ExecutionContext;

describe('CrmService integration', () => {
  let dataSource: DataSource;
  let service: CrmService;
  let domains: ReturnType<typeof createResourceServices>;
  const user = { userId: randomUUID(), userType: UserType.ADMIN };

  beforeAll(async () => {
    const database = newDb({ autoCreateForeignKeyIndices: true });
    database.public.registerFunction({
      name: 'current_database',
      implementation: () => 'di_ichi_crm_test',
    });
    database.public.registerFunction({
      name: 'btrim',
      args: [DataType.text],
      returns: DataType.text,
      implementation: (value: string) => value.trim(),
    });
    database.public.registerFunction({
      name: 'version',
      implementation: () => 'PostgreSQL 16',
    });
    database.public.registerFunction({
      name: 'uuid_generate_v4',
      returns: DataType.uuid,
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
    await dataSource.query(
      'CREATE UNIQUE INDEX uq_user_email_normalized ON "user" (LOWER(BTRIM(email)))',
    );
    domains = createResourceServices(dataSource);
    service = domains.crm;
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  it('creates weekly slots with the class and rejects overlapping or invalid slots', async () => {
    const course = await service.create(
      'course',
      {
        code: 'WEEKLY-COURSE',
        name: 'Weekly course',
        level: 'A1',
        defaultTuitionFee: 100,
        status: 'recruiting',
      },
      user,
    );
    const input = {
      code: 'WEEKLY-CLASS',
      name: 'Weekly class',
      courseId: course.id,
      maxSize: 20,
      startDate: '2026-11-02',
      endDate: '2027-03-02',
      status: 'upcoming',
    };
    const created = await service.create(
      'class',
      {
        ...input,
        weeklySchedule: [
          { weekday: 1, startTime: '18:00', endTime: '20:00' },
          { weekday: 3, startTime: '18:00', endTime: '20:00' },
        ],
      },
      user,
    );
    const slots = await dataSource
      .getRepository(CRM_ENTITY_MAP.classWeeklySchedule)
      .findBy({ classId: String(created.id) });
    expect(slots).toHaveLength(2);
    expect(slots.map((s) => s.weekday).sort()).toEqual([1, 3]);
    expect(slots[0].startTime.slice(0, 5)).toBe('18:00');
    await expect(
      service.create(
        'class',
        {
          ...input,
          code: 'WEEKLY-OVERLAP',
          weeklySchedule: [
            { weekday: 1, startTime: '18:00', endTime: '20:00' },
            { weekday: 1, startTime: '19:00', endTime: '21:00' },
          ],
        },
        user,
      ),
    ).rejects.toThrow('trùng nhau');
    await expect(
      service.create(
        'class',
        {
          ...input,
          code: 'WEEKLY-BAD-TIME',
          weeklySchedule: [
            { weekday: 1, startTime: '20:00', endTime: '18:00' },
          ],
        },
        user,
      ),
    ).rejects.toMatchObject({ status: 400 });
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

  it('ghi danh dùng lớp hiện có, chặn trùng và lớp đầy trong transaction, giữ ghi danh lịch sử', async () => {
    const branch = await service.create(
      'branch',
      { code: 'ENROLL-BRANCH', name: 'Enrollment branch', status: 'active' },
      user,
    );
    const course = await service.create(
      'course',
      {
        code: 'ENROLL-COURSE',
        name: 'Enrollment course',
        level: 'N5',
        defaultTuitionFee: 100,
        status: 'active',
      },
      user,
    );
    const classroom = await service.create(
      'class',
      {
        code: 'ENROLL-CLASS',
        name: 'Existing class',
        courseId: course.id,
        maxSize: 1,
        startDate: '2026-01-01',
        endDate: '2099-12-31',
        status: 'active',
      },
      user,
    );
    const students = await dataSource
      .getRepository(CRM_ENTITY_MAP.student)
      .save([
        {
          code: 'ENROLL-S1',
          branchId: branch.id,
          name: 'Enrollment student one',
          status: 'active',
          birthDateEstimated: false,
        },
        {
          code: 'ENROLL-S2',
          branchId: branch.id,
          name: 'Enrollment student two',
          status: 'active',
          birthDateEstimated: false,
        },
      ]);
    const input = {
      classId: classroom.id,
      studentId: students[0].id,
      enrolledAt: '2026-11-13',
      status: 'active',
      isCurrent: true,
    };
    const enrollment = await service.create('enrollment', input, user);
    expect(enrollment).toMatchObject(input);
    await expect(
      service.create('enrollment', input, user),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      service.create(
        'enrollment',
        { ...input, studentId: students[1].id },
        user,
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(
      await dataSource
        .getRepository(CRM_ENTITY_MAP.enrollment)
        .countBy({ classId: String(classroom.id), isCurrent: true }),
    ).toBe(1);
    await expect(
      service.create(
        'enrollment',
        {
          ...input,
          studentId: students[1].id,
          isCurrent: false,
          status: 'stopped',
          endedAt: '2026-11-13',
        },
        user,
      ),
    ).resolves.toMatchObject({ isCurrent: false });
    expect(
      await dataSource
        .getRepository(CRM_ENTITY_MAP.enrollment)
        .countBy({ classId: String(classroom.id) }),
    ).toBe(2);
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
    await new PermissionSeedService(dataSource).onApplicationBootstrap();
    const roles = await dataSource.getRepository(CRM_ENTITY_MAP.role).find();
    expect(roles.map(({ code }) => code).sort()).toEqual(
      [
        'super_admin',
        HR_SCHEDULER_ROLE.code,
        SUPER_HRM_ROLE.code,
        WORK_SHIFT_EMPLOYEE_ROLE.code,
      ].sort(),
    );
    expect(
      await dataSource.getRepository(CRM_ENTITY_MAP.permission).count(),
    ).toBe(
      CRM_RESOURCES.length * 4 +
        SHIFT_REPORT_PERMISSIONS.length +
        WORK_SHIFT_PERMISSIONS.length +
        POTENTIAL_CANDIDATE_PERMISSIONS.length +
        RECORD_PERMISSIONS.length,
    );
    // Các quyền ghi HRM được cấp qua vai trò riêng.
    expect(
      await dataSource.getRepository(CRM_ENTITY_MAP.rolePermission).count(),
    ).toBe(
      CRM_RESOURCES.length * 4 +
        SHIFT_REPORT_PERMISSIONS.length +
        WORK_SHIFT_PERMISSIONS.length +
        POTENTIAL_CANDIDATE_PERMISSIONS.length +
        RECORD_PERMISSIONS.length -
        // assign, employee.create/update/delete, department.manage, attendance.correct, teacher.manage
        7 +
        HR_SCHEDULER_ROLE.permissions.length +
        SUPER_HRM_ROLE.permissions.length +
        WORK_SHIFT_EMPLOYEE_ROLE.permissions.length,
    );
  });

  it('requires teacher email and provisions a linked account that can log in', async () => {
    const branch = await service.create(
      'branch',
      {
        code: 'TEACHER-LOGIN',
        name: 'Teacher login branch',
        status: 'active',
      },
      user,
    );
    const input = {
      code: 'TEACHER-LOGIN',
      branchId: branch.id,
      name: 'Teacher login',
      type: 'TEACHER',
      status: 'active',
    };
    const staffRepo = dataSource.getRepository(CRM_ENTITY_MAP.staff);
    const before = await staffRepo.count();
    for (const email of [undefined, null, '', '   ', 'invalid']) {
      await expect(
        service.create('staff', { ...input, email }, user),
      ).rejects.toThrow('Email');
    }
    expect(await staffRepo.count()).toBe(before);
    const teacher = await service.create(
      'staff',
      {
        ...input,
        email: '  Teacher.Login@Example.com  ',
      },
      user,
    );
    const accounts = dataSource.getRepository(CRM_ENTITY_MAP.userAccount);
    const account = await accounts
      .createQueryBuilder('account')
      .addSelect('account.passwordHash')
      .where('account.staffId = :id', { id: teacher.id })
      .getOneOrFail();
    expect(account.email).toBe('teacher.login@example.com');
    expect(account.scopeBranchId).toBe(branch.id);
    expect(account.status).toBe('ACTIVE');
    expect(await compare('123456', account.passwordHash)).toBe(true);
    expect(teacher).not.toHaveProperty('passwordHash');
    const role = await dataSource
      .getRepository(CRM_ENTITY_MAP.role)
      .findOneByOrFail({ code: 'teacher' });
    expect(
      await dataSource
        .getRepository(CRM_ENTITY_MAP.userRole)
        .countBy({ userId: account.id, roleId: role.id }),
    ).toBe(1);
    await expect(
      service.create(
        'staff',
        {
          ...input,
          code: 'TEACHER-DUPLICATE',
          email: 'TEACHER.LOGIN@EXAMPLE.COM',
        },
        user,
      ),
    ).rejects.toThrow('Email');
    expect(await staffRepo.count()).toBe(before + 1);
    const auth = new AuthService(
      accounts,
      dataSource.getRepository(CRM_ENTITY_MAP.userRole),
    );
    const secret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'teacher-provisioning-test';
    try {
      const login = await auth.staffLogin({
        email: account.email,
        password: '123456',
      });
      expect(login.userType).toBe(UserType.TEACHER);
      expect(login.branchId).toBe(branch.id);
    } finally {
      if (secret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = secret;
    }
  });

  it('quick-creates a teacher account with assignment and keeps retries idempotent', async () => {
    const branch = await service.create(
      'branch',
      {
        code: 'QUICK-TEACHER',
        name: 'Quick teacher branch',
        status: 'active',
      },
      user,
    );
    const course = await service.create(
      'course',
      {
        code: 'QUICK-TEACHER',
        name: 'Quick teacher course',
        level: 'A1',
        defaultTuitionFee: 100,
        status: 'active',
      },
      user,
    );
    const cls = await service.create(
      'class',
      {
        code: 'QUICK-TEACHER',
        name: 'Quick teacher class',
        courseId: course.id,
        maxSize: 20,
        startDate: '2026-11-02',
        endDate: '2027-03-02',
        status: 'active',
      },
      user,
    );
    await dataSource
      .getRepository(CRM_ENTITY_MAP.class)
      .update(String(cls.id), { scopeBranchId: String(branch.id) });
    const input = {
      requestId: randomUUID(),
      name: 'Quick teacher',
      email: ' Quick.Teacher@Example.com ',
      assignToClass: true,
    };
    await expect(
      domains.classes.createClassTeacher(
        String(cls.id),
        { ...input, email: '' },
        user,
      ),
    ).rejects.toThrow('Email');
    const result = await domains.classes.createClassTeacher(
      String(cls.id),
      input,
      user,
    );
    expect(result.teacher.email).toBe('quick.teacher@example.com');
    expect(result.assignment?.staffId).toBe(input.requestId);
    const accounts = dataSource.getRepository(CRM_ENTITY_MAP.userAccount);
    const account = await accounts
      .createQueryBuilder('account')
      .addSelect('account.passwordHash')
      .where('account.staffId = :id', { id: input.requestId })
      .getOneOrFail();
    expect(account.scopeBranchId).toBe(branch.id);
    expect(await compare('123456', account.passwordHash)).toBe(true);
    await domains.classes.createClassTeacher(String(cls.id), input, user);
    expect(await accounts.countBy({ staffId: input.requestId })).toBe(1);
    expect(
      await dataSource
        .getRepository(CRM_ENTITY_MAP.classStaff)
        .countBy({ classId: String(cls.id), staffId: input.requestId }),
    ).toBe(1);
    const duplicateId = randomUUID();
    await expect(
      domains.classes.createClassTeacher(
        String(cls.id),
        {
          ...input,
          requestId: duplicateId,
        },
        user,
      ),
    ).rejects.toThrow('Email');
    expect(
      await dataSource
        .getRepository(CRM_ENTITY_MAP.staff)
        .existsBy({ id: duplicateId }),
    ).toBe(false);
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
      const oldLogin = await auth.studentLogin({
        email: account.email,
        password: '123456',
      });
      expect(oldLogin.userType).toBe(UserType.STUDENT);
      const guard = new AuthGuard(new Reflector(), dataSource);
      await expect(
        guard.canActivate(requestContext(oldLogin.accessToken)),
      ).resolves.toBe(true);
      const identity = { userId: account.id, userType: UserType.STUDENT };
      await expect(
        auth.changeStudentPassword(identity, {
          currentPassword: 'wrong',
          newPassword: 'NewPassword2026!',
        }),
      ).rejects.toMatchObject({ status: 400 });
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
        guard.canActivate(requestContext(oldLogin.accessToken)),
      ).rejects.toMatchObject({ status: 401 });
      await expect(
        auth.studentLogin({ email: account.email, password: '123456' }),
      ).rejects.toMatchObject({ status: 401 });
      const newLogin = await auth.studentLogin({
        email: account.email,
        password: 'NewPassword2026!',
      });
      expect(newLogin.userId).toBe(account.id);
      expect(
        (
          jwt.verify(newLogin.accessToken, process.env.JWT_SECRET!) as {
            tokenVersion: number;
          }
        ).tokenVersion,
      ).toBe(1);
      await expect(
        guard.canActivate(requestContext(newLogin.accessToken)),
      ).resolves.toBe(true);
      await service.update(
        'userAccount',
        account.id,
        { password: 'AdminReset2026!' },
        user,
      );
      await expect(
        guard.canActivate(requestContext(newLogin.accessToken)),
      ).rejects.toMatchObject({ status: 401 });
      const resetLogin = await auth.studentLogin({
        email: account.email,
        password: 'AdminReset2026!',
      });
      expect(
        (
          jwt.verify(resetLogin.accessToken, process.env.JWT_SECRET!) as {
            tokenVersion: number;
          }
        ).tokenVersion,
      ).toBe(2);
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

  it('normalizes and validates email on generic user create/update and enforces case-insensitive uniqueness in the DB', async () => {
    const account = await service.create(
      'userAccount',
      {
        email: '  Case.Test@Example.com  ',
        password: 'Password2026!',
        status: 'ACTIVE',
      },
      user,
    );
    expect(account.email).toBe('case.test@example.com');
    await expect(
      service.create(
        'userAccount',
        {
          email: 'CASE.TEST@EXAMPLE.COM',
          password: 'Password2026!',
          status: 'ACTIVE',
        },
        user,
      ),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      service.create(
        'userAccount',
        { email: 'invalid', password: 'Password2026!', status: 'ACTIVE' },
        user,
      ),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.update(
        'userAccount',
        String(account.id),
        { email: 'invalid' },
        user,
      ),
    ).rejects.toMatchObject({ status: 400 });
    const other = await service.create(
      'userAccount',
      {
        email: 'other.case@example.com',
        password: 'Password2026!',
        status: 'ACTIVE',
      },
      user,
    );
    await expect(
      service.update(
        'userAccount',
        String(other.id),
        { email: 'CASE.TEST@EXAMPLE.COM' },
        user,
      ),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      dataSource.query(
        `INSERT INTO "user" (email, password_hash, status) VALUES (' CASE.TEST@EXAMPLE.COM ', 'test-only-hash', 'ACTIVE')`,
      ),
    ).rejects.toMatchObject({ driverError: { code: '23505' } });
    const edited = await service.update(
      'userAccount',
      String(account.id),
      { email: '  Edited.Case@Example.com ' },
      user,
    );
    expect(edited.email).toBe('edited.case@example.com');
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

  it('provisions a legacy student without email, exposes the real account status, and never resets an existing account', async () => {
    const branch = await dataSource
      .getRepository(CRM_ENTITY_MAP.branch)
      .findOneByOrFail({ code: 'CN-LOGIN' });
    const legacy = await dataSource.getRepository(CRM_ENTITY_MAP.student).save({
      code: 'HV-LEGACY',
      branchId: branch.id,
      name: 'Legacy student',
      status: StudentStatus.ACTIVE,
    });
    const students = new StudentService(
      dataSource.getRepository(CRM_ENTITY_MAP.student),
      service,
      dataSource,
      domains.students,
    );
    expect(await students.findOne(legacy.id)).toMatchObject({
      hasAccount: false,
      accountId: null,
      loginEmail: null,
    });
    const created = await students.createAccount(
      legacy.id,
      '  Legacy.Login@Example.com ',
      user,
    );
    expect(created).toMatchObject({
      studentId: legacy.id,
      email: 'legacy.login@example.com',
      userType: UserType.STUDENT,
    });
    const account = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .createQueryBuilder('account')
      .addSelect('account.passwordHash')
      .where('account.id = :id', { id: created.accountId })
      .getOneOrFail();
    expect(account.studentId).toBe(legacy.id);
    expect(await compare('123456', account.passwordHash)).toBe(true);
    const role = await dataSource
      .getRepository(CRM_ENTITY_MAP.role)
      .findOneByOrFail({ code: 'student' });
    expect(
      await dataSource
        .getRepository(CRM_ENTITY_MAP.userRole)
        .countBy({ userId: account.id, roleId: role.id }),
    ).toBe(1);
    expect(await students.findOne(legacy.id)).toMatchObject({
      email: created.email,
      hasAccount: true,
      accountId: account.id,
      loginEmail: created.email,
    });
    expect(
      (await students.findAll({ page: 1, size: 100 })).data.find(
        (s) => s.id === legacy.id,
      ),
    ).toMatchObject({ hasAccount: true, accountId: account.id });
    const auth = new AuthService(
      dataSource.getRepository(CRM_ENTITY_MAP.userAccount),
      dataSource.getRepository(CRM_ENTITY_MAP.userRole),
    );
    await auth.changeStudentPassword(
      { userId: account.id, userType: UserType.STUDENT },
      { currentPassword: '123456', newPassword: 'LegacyPassword2026!' },
    );
    await expect(
      students.createAccount(legacy.id, 'replacement@example.com', user),
    ).rejects.toMatchObject({ status: 409 });
    const unchanged = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .createQueryBuilder('account')
      .addSelect('account.passwordHash')
      .where('account.id = :id', { id: account.id })
      .getOneOrFail();
    expect(await compare('LegacyPassword2026!', unchanged.passwordHash)).toBe(
      true,
    );
    expect(unchanged.email).toBe(created.email);
    expect(
      await dataSource
        .getRepository(CRM_ENTITY_MAP.userAccount)
        .countBy({ studentId: legacy.id }),
    ).toBe(1);
  });

  it('rejects invalid, duplicate and unauthorized legacy-account requests without changing the student', async () => {
    const branch = await dataSource
      .getRepository(CRM_ENTITY_MAP.branch)
      .findOneByOrFail({ code: 'CN-LOGIN' });
    const legacy = await dataSource.getRepository(CRM_ENTITY_MAP.student).save({
      code: 'HV-LEGACY-ERROR',
      branchId: branch.id,
      name: 'No account',
      status: StudentStatus.TRIAL,
    });
    const usersBefore = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .count();
    for (const email of ['', 'invalid'])
      await expect(
        domains.students.createStudentAccount(legacy.id, email, user),
      ).rejects.toMatchObject({ status: 400 });
    await expect(
      domains.students.createStudentAccount(
        legacy.id,
        'LEGACY.LOGIN@EXAMPLE.COM',
        user,
      ),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      domains.students.createStudentAccount(
        legacy.id,
        'other.legacy@example.com',
        {
          userId: user.userId,
          userType: UserType.TEACHER,
        },
      ),
    ).rejects.toMatchObject({ status: 403 });
    const unchanged = await dataSource
      .getRepository(CRM_ENTITY_MAP.student)
      .findOneByOrFail({ id: legacy.id });
    expect(unchanged.email).toBeNull();
    expect(unchanged.status).toBe(StudentStatus.TRIAL);
    expect(
      await dataSource.getRepository(CRM_ENTITY_MAP.userAccount).count(),
    ).toBe(usersBefore);
    await dataSource
      .getRepository(CRM_ENTITY_MAP.student)
      .update(legacy.id, { deletedAt: new Date() });
    await expect(
      domains.students.createStudentAccount(
        legacy.id,
        'other.legacy@example.com',
        user,
      ),
    ).rejects.toMatchObject({ status: 404 });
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
        email: 'finance.teacher@example.test',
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
