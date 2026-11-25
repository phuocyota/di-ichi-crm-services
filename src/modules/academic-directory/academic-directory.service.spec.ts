import { randomUUID } from 'crypto';
import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CRM_ENTITIES, CRM_ENTITY_MAP } from '../entities';
import { AcademicDirectoryService } from './academic-directory.service';

describe('AcademicDirectoryService', () => {
  let dataSource: DataSource;
  let service: AcademicDirectoryService;
  let classId: string;
  let deletedClassId: string;
  let studentId: string;
  const sale = { userId: randomUUID(), userType: UserType.KINH_DOANH };

  beforeAll(async () => {
    const database = newDb({ autoCreateForeignKeyIndices: true });
    database.public.registerFunction({
      name: 'current_database',
      implementation: () => 'academic_directory_test',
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

    const save = <K extends keyof typeof CRM_ENTITY_MAP>(
      key: K,
      value: Record<string, unknown>,
    ) =>
      dataSource.getRepository<{ id: string }>(CRM_ENTITY_MAP[key]).save(value);

    const branch = await save('branch', {
      code: 'CN1',
      name: 'Cơ sở 1',
      status: 'active',
    });
    const course = await save('course', {
      code: 'KH1',
      name: 'Tiếng Anh Thiếu Nhi',
      defaultTuitionFee: 3000000,
      status: 'active',
    });
    const teacher = await save('staff', {
      code: 'GV1',
      branchId: branch.id,
      name: 'Cô Mai',
      type: 'TEACHER',
      status: 'active',
      phone: '0900000000',
    });
    const assistant = await save('staff', {
      code: 'TG1',
      branchId: branch.id,
      name: 'Trợ giảng Nam',
      type: 'TEACHER',
      status: 'active',
    });
    const room = await save('room', {
      branchId: branch.id,
      code: 'P1',
      name: 'Phòng 101',
      capacity: 20,
      status: 'active',
    });
    const classRow = await save('class', {
      code: 'L1',
      courseId: course.id,
      name: 'Lớp Starters 1',
      maxSize: 12,
      startDate: '2026-09-01',
      endDate: '2026-12-31',
      status: 'active',
    });
    classId = classRow.id;
    const deleted = await save('class', {
      code: 'L0',
      courseId: course.id,
      name: 'Lớp đã xóa',
      maxSize: 10,
      startDate: '2026-01-01',
      endDate: '2026-03-31',
      status: 'finished',
      deletedAt: new Date(),
    });
    deletedClassId = deleted.id;
    await save('classStaff', { classId, staffId: teacher.id, role: 'teacher' });
    await save('classStaff', {
      classId,
      staffId: assistant.id,
      role: 'assistant',
    });
    await save('classRoom', { classId, roomId: room.id });
    await save('classWeeklySchedule', {
      classId,
      weekday: 4,
      startTime: '18:00:00',
      endTime: '19:30:00',
    });
    await save('classWeeklySchedule', {
      classId,
      weekday: 2,
      startTime: '18:00:00',
      endTime: '19:30:00',
    });
    const student = await save('student', {
      code: 'HV1',
      branchId: branch.id,
      name: 'Bé An',
      phone: '0911111111',
      status: StudentStatus.ACTIVE,
      birthDateEstimated: false,
    });
    studentId = student.id;
    await save('enrollment', {
      studentId,
      classId,
      enrolledAt: '2026-09-01',
      status: 'active',
      isCurrent: true,
    });
    await save('enrollment', {
      studentId,
      classId: deletedClassId,
      enrolledAt: '2026-01-01',
      endedAt: '2026-03-31',
      status: 'completed',
      isCurrent: false,
    });

    service = new AcademicDirectoryService(dataSource);
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  it('ghép giáo viên, phòng, lịch tuần và sĩ số; bỏ lớp đã xóa', async () => {
    const result = await service.directory(sale);

    expect(result.classes).toHaveLength(1);
    expect(result.classes[0]).toMatchObject({
      id: classId,
      courseCode: 'KH1',
      courseName: 'Tiếng Anh Thiếu Nhi',
      teachers: ['Cô Mai'],
      rooms: ['Phòng 101'],
      currentSize: 1,
      maxSize: 12,
    });
    expect(result.classes[0].weeklySlots.map((slot) => slot.weekday)).toEqual([
      2, 4,
    ]);
    expect(result.courses).toEqual([
      expect.objectContaining({ code: 'KH1', classCount: 1 }),
    ]);
    // Chỉ trả tên giáo viên, không lộ hồ sơ nhân sự.
    expect(JSON.stringify(result)).not.toContain('0900000000');
  });

  it('trả học viên đang ghi danh của lớp với các trường hiển thị', async () => {
    await expect(service.classStudents(sale, classId)).resolves.toEqual([
      expect.objectContaining({
        classId,
        studentId,
        status: 'active',
        student: {
          id: studentId,
          code: 'HV1',
          name: 'Bé An',
          phone: '0911111111',
          className: null,
        },
      }),
    ]);
    await expect(
      service.classStudents(sale, deletedClassId),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('chặn giáo viên và học viên', async () => {
    for (const userType of [UserType.TEACHER, UserType.STUDENT]) {
      const user: JwtPayload = { userId: randomUUID(), userType };
      await expect(service.directory(user)).rejects.toMatchObject({
        status: 403,
      });
      await expect(service.classStudents(user, classId)).rejects.toMatchObject({
        status: 403,
      });
    }
  });
});
