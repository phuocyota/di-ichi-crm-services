import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { ClassRoomEntity } from 'src/modules/class-room/class-room.entity';
import { ClassStaffEntity } from 'src/modules/class-staff/class-staff.entity';
import { ClassWeeklyScheduleEntity } from 'src/modules/class-weekly-schedule/class-weekly-schedule.entity';
import { ClassEntity } from 'src/modules/class/class.entity';
import { CourseEntity } from 'src/modules/course/course.entity';
import { EnrollmentEntity } from 'src/modules/enrollment/enrollment.entity';
import { RoomEntity } from 'src/modules/room/room.entity';
import { StaffEntity } from 'src/modules/staff/staff.entity';
import { StudentEntity } from 'src/modules/student/student.entity';
import { DataSource, In, IsNull } from 'typeorm';

const groupBy = <T, K>(rows: T[], key: (row: T) => K) => {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const value = key(row);
    const group = groups.get(value);
    if (group) group.push(row);
    else groups.set(value, [row]);
  }
  return groups;
};

/**
 * Danh mục khóa học/lớp học cho portal nhân viên: ghép giáo viên, phòng, lịch tuần và sĩ số
 * ở server để client không phải tải toàn bộ hồ sơ nhân sự/phòng. Phạm vi chi nhánh do RLS áp dụng.
 */
@Injectable()
export class AcademicDirectoryService extends BaseService {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async directory(user: JwtPayload) {
    this.assertStaff(user);
    const repo = this.dataSource;
    const [courses, classes] = await Promise.all([
      repo.getRepository(CourseEntity).find({ order: { name: 'ASC' } }),
      repo.getRepository(ClassEntity).find({
        where: { deletedAt: IsNull() },
        order: { startDate: 'DESC', name: 'ASC' },
      }),
    ]);
    const classIds = classes.map((item) => item.id);
    const [classStaff, slots, classRooms, enrollments] = classIds.length
      ? await Promise.all([
          repo
            .getRepository(ClassStaffEntity)
            .findBy({ classId: In(classIds) }),
          repo.getRepository(ClassWeeklyScheduleEntity).find({
            where: { classId: In(classIds) },
            order: { weekday: 'ASC', startTime: 'ASC' },
          }),
          repo.getRepository(ClassRoomEntity).findBy({ classId: In(classIds) }),
          repo
            .getRepository(EnrollmentEntity)
            .findBy({ classId: In(classIds), isCurrent: true }),
        ])
      : [[], [], [], []];
    const teacherLinks = classStaff.filter(
      (link) => link.role.trim().toLowerCase() === 'teacher',
    );
    const staffIds = [...new Set(teacherLinks.map((link) => link.staffId))];
    const roomIds = [...new Set(classRooms.map((link) => link.roomId))];
    const [staff, rooms] = await Promise.all([
      staffIds.length
        ? repo.getRepository(StaffEntity).find({
            select: { id: true, name: true },
            where: { id: In(staffIds) },
          })
        : ([] as StaffEntity[]),
      roomIds.length
        ? repo.getRepository(RoomEntity).find({
            select: { id: true, name: true },
            where: { id: In(roomIds) },
          })
        : ([] as RoomEntity[]),
    ]);

    const courseById = new Map(courses.map((course) => [course.id, course]));
    const staffName = new Map(staff.map((item) => [item.id, item.name]));
    const roomName = new Map(rooms.map((item) => [item.id, item.name]));
    const teachersByClass = groupBy(teacherLinks, (link) => link.classId);
    const slotsByClass = groupBy(slots, (slot) => slot.classId);
    const roomsByClass = groupBy(classRooms, (link) => link.classId);
    const sizeByClass = groupBy(enrollments, (item) => item.classId);
    const classCountByCourse = groupBy(classes, (item) => item.courseId);
    const names = (ids: string[], lookup: Map<string, string>) =>
      ids.map((id) => lookup.get(id)).filter((name): name is string => !!name);

    return {
      courses: courses.map((course) => ({
        id: course.id,
        code: course.code,
        name: course.name,
        level: course.level ?? null,
        ageRange: course.ageRange ?? null,
        duration: course.duration ?? null,
        outputCertificate: course.outputCertificate ?? null,
        orientation: course.orientation ?? null,
        defaultTuitionFee: course.defaultTuitionFee ?? null,
        status: course.status,
        classCount: classCountByCourse.get(course.id)?.length ?? 0,
      })),
      classes: classes.map((item) => {
        const course = courseById.get(item.courseId);
        return {
          id: item.id,
          code: item.code,
          name: item.name,
          courseId: item.courseId,
          courseCode: course?.code ?? null,
          courseName: course?.name ?? null,
          teachers: names(
            (teachersByClass.get(item.id) ?? []).map((link) => link.staffId),
            staffName,
          ),
          rooms: names(
            (roomsByClass.get(item.id) ?? []).map((link) => link.roomId),
            roomName,
          ),
          weeklySlots: (slotsByClass.get(item.id) ?? []).map((slot) => ({
            weekday: slot.weekday,
            startTime: slot.startTime,
            endTime: slot.endTime,
          })),
          currentSize: sizeByClass.get(item.id)?.length ?? 0,
          maxSize: item.maxSize,
          status: item.status,
          startDate: item.startDate,
          endDate: item.endDate,
        };
      }),
    };
  }

  /** Học viên đang ghi danh hiện tại của một lớp; chỉ trả các trường cần hiển thị. */
  async classStudents(user: JwtPayload, classId: string) {
    this.assertStaff(user);
    const exists = await this.dataSource
      .getRepository(ClassEntity)
      .existsBy({ id: classId, deletedAt: IsNull() });
    if (!exists) throw new NotFoundException('Lớp không tồn tại');
    const enrollments = await this.dataSource
      .getRepository(EnrollmentEntity)
      .find({
        where: { classId, isCurrent: true },
        order: { enrolledAt: 'ASC' },
      });
    const studentIds = [...new Set(enrollments.map((item) => item.studentId))];
    const students = studentIds.length
      ? await this.dataSource.getRepository(StudentEntity).find({
          select: {
            id: true,
            code: true,
            name: true,
            phone: true,
            className: true,
          },
          where: { id: In(studentIds), deletedAt: IsNull() },
        })
      : [];
    const studentById = new Map(students.map((item) => [item.id, item]));
    return enrollments.map((enrollment) => {
      const student = studentById.get(enrollment.studentId);
      return {
        id: enrollment.id,
        classId: enrollment.classId,
        studentId: enrollment.studentId,
        status: enrollment.status,
        student: student
          ? {
              id: student.id,
              code: student.code,
              name: student.name,
              phone: student.phone ?? null,
              className: student.className ?? null,
            }
          : null,
      };
    });
  }

  // Giáo viên và học viên có cổng riêng, lọc theo lớp được phân công; endpoint này xem cả chi nhánh.
  private assertStaff(user: JwtPayload) {
    if (
      user.userType === UserType.STUDENT ||
      user.userType === UserType.TEACHER
    )
      throw new ForbiddenException('Chức năng dành cho nhân viên');
  }
}
