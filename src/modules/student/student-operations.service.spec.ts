import { randomUUID } from 'crypto';
import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { CRM_ENTITIES } from '../entities';
import { UserType } from 'src/common/enum/user-type.enum';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { BranchEntity } from '../branch/branch.entity';
import { StaffEntity } from '../staff/staff.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { UserStatus } from '../user-account/user-account.enum';
import { StudentEntity } from './student.entity';
import { CourseEntity } from '../course/course.entity';
import { ClassEntity } from '../class/class.entity';
import { RoomEntity } from '../room/room.entity';
import { ClassRoomEntity } from '../class-room/class-room.entity';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';
import { StudentStatusHistoryEntity } from '../student-status-history/student-status-history.entity';
import { AuditLogEntity } from '../audit-log/audit-log.entity';
import { StudentOperationsService } from './student-operations.service';
import { StudentProfileService } from './student-profile.service';
import {
  StudentProfileQueryDto,
  StudentStatusActionDto,
} from './dto/student-operations.dto';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

describe('Student operations and profile integration (isolated in-memory database)', () => {
  let source: DataSource;
  let operations: StudentOperationsService;
  let profile: StudentProfileService;
  let admin: { userId: string; userType: UserType };

  beforeAll(async () => {
    const database = newDb({ autoCreateForeignKeyIndices: true });
    database.public.registerFunction({
      name: 'current_database',
      implementation: () => 'test',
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
    source = database.adapters.createTypeormDataSource({
      type: 'postgres',
      entities: CRM_ENTITIES,
      synchronize: true,
    }) as DataSource;
    await source.initialize();
    operations = new StudentOperationsService(source);
    profile = new StudentProfileService(source);
    const branch = await source
      .getRepository(BranchEntity)
      .save({ code: randomUUID(), name: 'Admin branch', status: 'active' });
    const staff = await source.getRepository(StaffEntity).save({
      code: randomUUID(),
      name: 'Admin',
      type: 'ADMIN',
      status: 'active',
      branchId: branch.id,
    });
    const user = await source.getRepository(UserAccountEntity).save({
      staffId: staff.id,
      email: `${randomUUID()}@example.test`,
      passwordHash: 'test-only',
      status: UserStatus.ACTIVE,
    });
    admin = { userId: user.id, userType: UserType.ADMIN };
  }, 30000);

  afterAll(async () => {
    if (source?.isInitialized) await source.destroy();
  });

  async function fixture() {
    const branch = await source
      .getRepository(BranchEntity)
      .save({ code: randomUUID(), name: 'Branch', status: 'active' });
    const student = await source.getRepository(StudentEntity).save({
      code: randomUUID(),
      name: 'Student',
      branchId: branch.id,
      status: StudentStatus.ACTIVE,
      createdBy: admin.userId,
    });
    const course = await source
      .getRepository(CourseEntity)
      .save({ code: randomUUID(), name: 'Course', status: 'active' });
    const classroom = await source.getRepository(ClassEntity).save({
      code: randomUUID(),
      name: 'Class',
      courseId: course.id,
      maxSize: 2,
      startDate: '2020-01-01',
      endDate: '2099-12-31',
      status: 'active',
    });
    const target = await source.getRepository(ClassEntity).save({
      code: randomUUID(),
      name: 'Target',
      courseId: course.id,
      maxSize: 1,
      startDate: '2020-01-01',
      endDate: '2099-12-31',
      status: 'active',
    });
    const room = await source.getRepository(RoomEntity).save({
      code: randomUUID(),
      name: 'Room',
      branchId: branch.id,
      capacity: 10,
      status: 'active',
    });
    await source
      .getRepository(ClassRoomEntity)
      .save({ classId: target.id, roomId: room.id });
    const enrollment = await source.getRepository(EnrollmentEntity).save({
      studentId: student.id,
      classId: classroom.id,
      enrolledAt: '2020-01-01',
      status: 'active',
      isCurrent: true,
    });
    return { student, enrollment, classroom, target, branch };
  }

  it('reserves then stops the student, updates enrollments and writes actor history', async () => {
    const { student, enrollment } = await fixture();
    const reserved = await operations.changeStatus(
      student.id,
      'reserve',
      { effectiveDate: '2020-01-02', reason: 'Reserve' },
      admin,
    );
    expect(reserved.student.status).toBe(StudentStatus.RESERVED);
    expect(
      (
        await source
          .getRepository(EnrollmentEntity)
          .findOneByOrFail({ id: enrollment.id })
      ).status,
    ).toBe('reserved');
    const stopped = await operations.changeStatus(
      student.id,
      'stop',
      { effectiveDate: '2020-01-03', reason: 'Stop' },
      admin,
    );
    expect(stopped.student.status).toBe(StudentStatus.STOPPED);
    const saved = await source
      .getRepository(EnrollmentEntity)
      .findOneByOrFail({ id: enrollment.id });
    expect(saved.isCurrent).toBe(false);
    expect(saved.endedAt).toBe('2020-01-03');
    expect(
      await source
        .getRepository(StudentStatusHistoryEntity)
        .countBy({ studentId: student.id }),
    ).toBe(2);
    expect(
      await source
        .getRepository(AuditLogEntity)
        .countBy({ entityId: student.id, actorUserId: admin.userId }),
    ).toBe(2);
  });

  it('transfers only the requested enrollment and preserves the original one', async () => {
    const { student, enrollment, target } = await fixture();
    const result = await operations.transfer(
      student.id,
      {
        enrollmentId: enrollment.id,
        targetClassId: target.id,
        effectiveDate: '2020-01-02',
        reason: 'Transfer',
      },
      admin,
    );
    expect(result.source.isCurrent).toBe(false);
    expect(result.destination.classId).toBe(target.id);
    expect(result.destination.isCurrent).toBe(true);
    expect(
      await source
        .getRepository(EnrollmentEntity)
        .countBy({ studentId: student.id }),
    ).toBe(2);
    expect(
      await source
        .getRepository(AuditLogEntity)
        .countBy({ entityId: student.id, action: 'transfer_class' }),
    ).toBe(1);
  });

  it('rejects a full class before closing the source enrollment', async () => {
    const { student, enrollment, target } = await fixture();
    const other = await source.getRepository(StudentEntity).save({
      code: randomUUID(),
      name: 'Other student',
      branchId: student.branchId,
      status: StudentStatus.ACTIVE,
    });
    await source.getRepository(EnrollmentEntity).save({
      studentId: other.id,
      classId: target.id,
      enrolledAt: '2020-01-01',
      status: 'active',
      isCurrent: true,
    });
    await expect(
      operations.transfer(
        student.id,
        {
          enrollmentId: enrollment.id,
          targetClassId: target.id,
          effectiveDate: '2020-01-02',
          reason: 'Full',
        },
        admin,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      (
        await source
          .getRepository(EnrollmentEntity)
          .findOneByOrFail({ id: enrollment.id })
      ).isCurrent,
    ).toBe(true);
    expect(
      await source
        .getRepository(AuditLogEntity)
        .countBy({ entityId: student.id }),
    ).toBe(0);
  });

  it('extends an individual enrollment without changing the class end date', async () => {
    const { student, enrollment, classroom } = await fixture();
    await operations.extend(
      student.id,
      {
        enrollmentId: enrollment.id,
        expiresAt: '2100-01-01',
        reason: 'Extend',
      },
      admin,
    );
    expect(
      (
        await source
          .getRepository(EnrollmentEntity)
          .findOneByOrFail({ id: enrollment.id })
      ).expiresAt,
    ).toBe('2100-01-01');
    expect(
      (
        await source
          .getRepository(ClassEntity)
          .findOneByOrFail({ id: classroom.id })
      ).endDate,
    ).toBe('2099-12-31');
    await expect(
      operations.extend(
        student.id,
        {
          enrollmentId: enrollment.id,
          expiresAt: '2099-01-01',
          reason: 'Shorter',
        },
        admin,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects future effective dates and non-admin writes', async () => {
    const { student } = await fixture();
    await expect(
      operations.changeStatus(
        student.id,
        'reserve',
        { effectiveDate: '2200-01-01', reason: 'Future' },
        admin,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(() =>
      operations.changeStatus(
        student.id,
        'stop',
        { effectiveDate: '2020-01-02', reason: 'No access' },
        { ...admin, userType: UserType.KINH_DOANH },
      ),
    ).toThrow(ForbiddenException);
    expect(
      (
        await source
          .getRepository(StudentEntity)
          .findOneByOrFail({ id: student.id })
      ).status,
    ).toBe(StudentStatus.ACTIVE);
  });

  it('loads a real profile, keeps admin-created Sale null and returns empty records for the selected student', async () => {
    const { student } = await fixture();
    const query = Object.assign(new StudentProfileQueryDto(), {
      section: 'overview',
    });
    const result = await profile.getProfile(student.id, query, admin);
    expect(result?.student.id).toBe(student.id);
    expect(result?.sale).toBeNull();
    expect(result && 'enrollments' in result && result.enrollments.total).toBe(
      1,
    );
    expect(result && 'guardians' in result && result.guardians.items).toEqual(
      [],
    );
    const scores = await profile.getProfile(
      student.id,
      { ...query, section: 'scores' },
      admin,
    );
    expect(scores && 'scores' in scores && scores.scores.total).toBe(0);
    await expect(
      profile.getProfile(student.id, query, {
        ...admin,
        userType: UserType.KINH_DOANH,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it.each(['attendance', 'homework', 'tuition', 'history', 'certificates'])(
    'loads the %s profile section without fabricated records',
    async (section) => {
      const { student } = await fixture();
      const result = await profile.getProfile(
        student.id,
        { ...new StudentProfileQueryDto(), section },
        admin,
      );
      expect(result?.student.id).toBe(student.id);
      for (const [key, value] of Object.entries(result ?? {})) {
        if (
          key !== 'student' &&
          key !== 'sale' &&
          value &&
          typeof value === 'object' &&
          'total' in value
        ) {
          expect((value as { total: unknown }).total).toBe(0);
        }
      }
    },
  );

  it('rejects an enrollment belonging to a different student', async () => {
    const first = await fixture();
    const second = await fixture();
    await expect(
      operations.extend(
        first.student.id,
        {
          enrollmentId: second.enrollment.id,
          expiresAt: '2100-01-01',
          reason: 'Wrong student',
        },
        admin,
      ),
    ).rejects.toThrow('Không tìm thấy ghi danh hiện tại');
  });

  it('parses page/size strings and rejects invalid query numbers and blank reasons', async () => {
    const query = plainToInstance(PaginationRequestDto, {
      page: '2',
      size: '50',
    });
    expect(await validate(query)).toHaveLength(0);
    expect(query.page).toBe(2);
    for (const value of [{ page: '1.5' }, { size: '101' }, { page: 'bad' }])
      expect(
        await validate(plainToInstance(PaginationRequestDto, value)),
      ).not.toHaveLength(0);
    expect(
      await validate(
        plainToInstance(StudentStatusActionDto, {
          effectiveDate: '2020-01-01',
          reason: '   ',
        }),
      ),
    ).not.toHaveLength(0);
  });
});
