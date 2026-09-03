import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, SelectQueryBuilder } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ScheduleEntity } from './schedule.entity';
import {
  CreateScheduleDto,
  UpdateScheduleDto,
} from './dto/create-schedule.dto';
import { GetScheduleDto } from './dto/get-schedule.dto';
import { ScheduleSummaryQueryDto } from './dto/schedule-summary-query.dto';
import { ScheduleSummaryResponseDto } from './dto/schedule-summary.dto';
import { ScheduleStatus } from './schedule.enum';

@Injectable()
export class ScheduleService {
  constructor(
    @InjectRepository(ScheduleEntity)
    readonly scheduleRepo: Repository<ScheduleEntity>,
    private readonly crmService: CrmService,
    private readonly dataSource: DataSource,
  ) {}

  create(dto: CreateScheduleDto, user: JwtPayload) {
    return this.crmService.create('schedule', { ...dto }, user);
  }

  findAll(query: GetScheduleDto) {
    return this.crmService.findAll('schedule', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('schedule', id);
  }

  async getSummary(
    query: ScheduleSummaryQueryDto,
  ): Promise<ScheduleSummaryResponseDto> {
    if (new Date(query.startAt) >= new Date(query.endAt)) {
      throw new BadRequestException('startAt phải nhỏ hơn endAt');
    }

    interface StatisticsRow {
      today_classes: string;
      checked_classes: string;
      upcoming_classes: string;
      conflict_classes: string;
    }
    interface ScheduleRow {
      id: string;
      class_id: string;
      class_code: string;
      class_name: string;
      course_id: string;
      course: string;
      teacher_id: string;
      teacher: string;
      room_id: string | null;
      room: string | null;
      branch_id: string;
      branch: string;
      start_at: Date | string;
      end_at: Date | string;
      status: ScheduleStatus;
      lesson_note: string | null;
      teacher_note: string | null;
      parent_schedule_id: string | null;
      cancelled_at: Date | string | null;
      teacher_confirmed_at: Date | string | null;
      teacher_confirmed_by: string | null;
      livekit_room_created_at: Date | string | null;
    }
    interface IdNameRow {
      id: string;
      name: string;
    }
    interface ClassOptionRow extends IdNameRow {
      code: string;
      course_id: string;
    }
    interface RoomOptionRow extends IdNameRow {
      branch_id: string;
    }

    const baseQuery = this.createSummaryQuery(query);
    const [
      statistics,
      scheduleRows,
      branches,
      courses,
      classes,
      teachers,
      rooms,
    ] = await Promise.all([
      baseQuery
        .clone()
        .select(
          'COUNT(*) FILTER (WHERE "schedule"."start_at"::date = CURRENT_DATE)',
          'today_classes',
        )
        .addSelect(
          "COUNT(*) FILTER (WHERE schedule.status = 'checked')",
          'checked_classes',
        )
        .addSelect(
          "COUNT(*) FILTER (WHERE schedule.status = 'upcoming')",
          'upcoming_classes',
        )
        .addSelect(
          "COUNT(*) FILTER (WHERE schedule.status = 'conflict')",
          'conflict_classes',
        )
        .getRawOne<StatisticsRow>(),
      baseQuery
        .clone()
        .select('schedule.id', 'id')
        .addSelect('schedule.classId', 'class_id')
        .addSelect('class.code', 'class_code')
        .addSelect('class.name', 'class_name')
        .addSelect('course.id', 'course_id')
        .addSelect('course.name', 'course')
        .addSelect('schedule.teacherId', 'teacher_id')
        .addSelect('teacher.name', 'teacher')
        .addSelect('schedule.roomId', 'room_id')
        .addSelect('room.name', 'room')
        .addSelect('schedule.branchId', 'branch_id')
        .addSelect('branch.name', 'branch')
        .addSelect('schedule.startAt', 'start_at')
        .addSelect('schedule.endAt', 'end_at')
        .addSelect('schedule.status', 'status')
        .addSelect('schedule.lessonNote', 'lesson_note')
        .addSelect('schedule.teacherNote', 'teacher_note')
        .addSelect('schedule.parentScheduleId', 'parent_schedule_id')
        .addSelect('schedule.cancelledAt', 'cancelled_at')
        .addSelect('schedule.teacherConfirmedAt', 'teacher_confirmed_at')
        .addSelect('schedule.teacherConfirmedBy', 'teacher_confirmed_by')
        .addSelect('schedule.livekitRoomCreatedAt', 'livekit_room_created_at')
        .orderBy('schedule.startAt', 'ASC')
        .getRawMany<ScheduleRow>(),
      this.dataSource.query<IdNameRow[]>(`
        SELECT id, name FROM branch ORDER BY name
      `),
      this.dataSource.query<IdNameRow[]>(`
        SELECT id, name FROM course ORDER BY name
      `),
      this.dataSource.query<ClassOptionRow[]>(`
        SELECT id, code, name, course_id FROM "class"
        WHERE deleted_at IS NULL
        ORDER BY name
      `),
      this.dataSource.query<IdNameRow[]>(`
        SELECT id, name FROM staff
        WHERE deleted_at IS NULL
          AND LOWER(type) IN ('teacher', 'giao_vien', 'giáo viên')
        ORDER BY name
      `),
      this.dataSource.query<RoomOptionRow[]>(`
        SELECT id, name, branch_id FROM room ORDER BY name
      `),
    ]);

    const number = (value: string | undefined) => Number(value ?? 0);
    return {
      statistics: {
        todayClasses: number(statistics?.today_classes),
        checkedClasses: number(statistics?.checked_classes),
        upcomingClasses: number(statistics?.upcoming_classes),
        conflictClasses: number(statistics?.conflict_classes),
      },
      schedules: scheduleRows.map((row) => ({
        id: row.id,
        classId: row.class_id,
        classCode: row.class_code,
        className: row.class_name,
        courseId: row.course_id,
        course: row.course,
        teacherId: row.teacher_id,
        teacher: row.teacher,
        roomId: row.room_id,
        room: row.room,
        branchId: row.branch_id,
        branch: row.branch,
        start: new Date(row.start_at).toISOString(),
        end: new Date(row.end_at).toISOString(),
        status: row.status,
        lessonNote: row.lesson_note,
        teacherNote: row.teacher_note,
        parentScheduleId: row.parent_schedule_id,
        cancelledAt: row.cancelled_at
          ? new Date(row.cancelled_at).toISOString()
          : null,
        teacherConfirmedAt: row.teacher_confirmed_at
          ? new Date(row.teacher_confirmed_at).toISOString()
          : null,
        teacherConfirmedBy: row.teacher_confirmed_by,
        livekitRoomCreatedAt: row.livekit_room_created_at
          ? new Date(row.livekit_room_created_at).toISOString()
          : null,
      })),
      filterOptions: {
        branches,
        courses,
        classes: classes.map((item) => ({
          id: item.id,
          code: item.code,
          name: item.name,
          courseId: item.course_id,
        })),
        teachers,
        rooms: rooms.map((item) => ({
          id: item.id,
          name: item.name,
          branchId: item.branch_id,
        })),
      },
      teacherLeaves: [],
    };
  }

  private createSummaryQuery(
    query: ScheduleSummaryQueryDto,
  ): SelectQueryBuilder<ScheduleEntity> {
    const builder = this.scheduleRepo
      .createQueryBuilder('schedule')
      .innerJoin('schedule.class', 'class')
      .innerJoin('class.course', 'course')
      .innerJoin('schedule.teacher', 'teacher')
      .leftJoin('schedule.room', 'room')
      .innerJoin('schedule.branch', 'branch')
      .where('schedule.startAt < :endAt', { endAt: query.endAt })
      .andWhere('schedule.endAt > :startAt', { startAt: query.startAt });

    if (query.branchId) {
      builder.andWhere('schedule.branchId = :branchId', {
        branchId: query.branchId,
      });
    }
    if (query.courseId) {
      builder.andWhere('course.id = :courseId', { courseId: query.courseId });
    }
    if (query.classId) {
      builder.andWhere('schedule.classId = :classId', {
        classId: query.classId,
      });
    }
    if (query.teacherId) {
      builder.andWhere('schedule.teacherId = :teacherId', {
        teacherId: query.teacherId,
      });
    }
    if (query.roomId) {
      builder.andWhere('schedule.roomId = :roomId', {
        roomId: query.roomId,
      });
    }
    if (query.status) {
      builder.andWhere('schedule.status = :status', { status: query.status });
    }
    return builder;
  }

  async update(id: string, dto: UpdateScheduleDto, user: JwtPayload) {
    const current = await this.scheduleRepo.findOne({ where: { id } });
    const result = await this.crmService.update(
      'schedule',
      id,
      { ...dto },
      user,
    );
    if (current && this.invalidatesTeacherConfirmation(current, dto)) {
      await this.scheduleRepo.update(id, {
        teacherConfirmedAt: null,
        teacherConfirmedBy: null,
        livekitRoomCreatedAt: null,
      });
      return this.crmService.findOne('schedule', id);
    }
    return result;
  }

  private invalidatesTeacherConfirmation(
    current: ScheduleEntity,
    dto: UpdateScheduleDto,
  ) {
    const changed = <K extends keyof UpdateScheduleDto>(key: K) => {
      const next = dto[key];
      if (next === undefined) return false;
      if (key === 'startAt' || key === 'endAt') {
        return (
          new Date(String(next)).getTime() !==
          new Date(String(current[key])).getTime()
        );
      }
      return next !== current[key as keyof ScheduleEntity];
    };
    return (
      changed('classId') ||
      changed('teacherId') ||
      changed('roomId') ||
      changed('branchId') ||
      changed('startAt') ||
      changed('endAt') ||
      changed('status')
    );
  }

  remove(id: string) {
    return this.crmService.remove('schedule', id);
  }
}
