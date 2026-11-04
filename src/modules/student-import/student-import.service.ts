import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { isEmail } from 'class-validator';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { DataSource } from 'typeorm';
import { ClassEntity } from '../class/class.entity';
import { CourseEntity } from '../course/course.entity';
import { StaffEntity } from '../staff/staff.entity';
import { StudentEntity } from '../student/student.entity';
import {
  ImportCreatedDto,
  ImportSkippedDto,
  ImportStudentResponseDto,
} from './dto/import-student.dto';
import { parseExcel, RawStudentRow } from './excel-parser.util';

interface ClassMap {
  byCode: Map<string, { id: string; startDate: string; courseId: string }>;
}

interface CourseMap {
  byLevel: Map<string, { id: string; name: string }>;
}

interface StaffMap {
  byName: Map<string, { id: string }>;
}

@Injectable()
export class StudentImportService extends BaseService {
  private readonly logger = new Logger(StudentImportService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly crmService: CrmService,
  ) {
    super();
  }

  async import(
    file: Buffer,
    user: JwtPayload,
  ): Promise<ImportStudentResponseDto> {
    const branchId = user.branchId;
    if (!branchId) {
      throw new BadRequestException('User không thuộc chi nhánh nào');
    }

    // 1. Parse Excel
    const sheets = parseExcel(file);
    const totalRows = sheets.reduce((sum, s) => sum + s.rows.length, 0);

    // 2. Preload lookups
    const [classMap, courseMap, staffMap] = await Promise.all([
      this.preloadClasses(),
      this.preloadCourses(),
      this.preloadStaff(),
    ]);

    const created: ImportCreatedDto[] = [];
    const skipped: ImportSkippedDto[] = [];

    // 3. Process từng row — mỗi row là 1 sub-transaction độc lập
    for (const { sheetName, rows } of sheets) {
      for (const rawRow of rows) {
        const result = await this.processRow(
          rawRow,
          sheetName,
          branchId,
          classMap,
          courseMap,
          staffMap,
          user,
        );
        if (result.kind === 'created') {
          created.push(result.payload);
        } else {
          skipped.push(result.payload);
        }
      }
    }

    return {
      summary: {
        totalRows,
        created: created.length,
        skipped: skipped.length,
      },
      created,
      skipped,
    };
  }

  private async processRow(
    raw: RawStudentRow,
    sheetName: string,
    branchId: string,
    classMap: ClassMap,
    courseMap: CourseMap,
    staffMap: StaffMap,
    user: JwtPayload,
  ): Promise<
    | { kind: 'created'; payload: ImportCreatedDto }
    | { kind: 'skipped'; payload: ImportSkippedDto }
  > {
    const baseSkip = {
      rowNumber: raw.rowNumber,
      sheetName,
      studentCode: raw.studentCode ?? '',
      studentName: raw.studentName ?? undefined,
    };
    if (!raw.email || !isEmail(raw.email.trim())) {
      return {
        kind: 'skipped',
        payload: {
          ...baseSkip,
          reason: 'error',
          message:
            'Bắt buộc nhập email học viên hợp lệ để tạo tài khoản đăng nhập',
        },
      };
    }

    // 1. Validate tối thiểu
    if (
      !raw.studentCode ||
      !raw.studentName ||
      !raw.classCode ||
      raw.courseLevel === null ||
      raw.courseLevel === undefined
    ) {
      return {
        kind: 'skipped',
        payload: {
          ...baseSkip,
          reason: 'missing_required_fields',
        },
      };
    }

    // 2. Check class tồn tại
    const classInfo = classMap.byCode.get(raw.classCode);
    if (!classInfo) {
      return {
        kind: 'skipped',
        payload: {
          ...baseSkip,
          reason: 'class_not_found',
          classCode: raw.classCode,
          classStartDate: undefined, // field không dùng, giữ shape DTO ổn định
        } as ImportSkippedDto,
      };
    }

    // 3. Map course
    const levelKey = String(raw.courseLevel);
    const course = courseMap.byLevel.get(levelKey);
    if (!course) {
      return {
        kind: 'skipped',
        payload: {
          ...baseSkip,
          reason: 'course_not_found',
          courseLevel: raw.courseLevel,
        },
      };
    }

    // 4. Map collector
    const collector = raw.salesName ? staffMap.byName.get(raw.salesName) : null;

    // 5. Tạo tất cả — mỗi crmService.create là 1 transaction riêng
    // Nếu 1 row fail giữa chừng (vd: lỗi tạo finance), row đó rollback độc lập,
    // các row trước đó (student, guardian, enrollment) sẽ vẫn được commit.
    // Match hành vi plan: skip row lỗi, tiếp tục các row tiếp theo.
    try {
      // 5a. Check trùng student.code
      const existing = await this.dataSource
        .getRepository(StudentEntity)
        .findOne({ where: { code: raw.studentCode! } });
      if (existing) {
        return {
          kind: 'skipped' as const,
          payload: {
            ...baseSkip,
            reason: 'exists' as const,
            existingStudent: {
              id: String(existing.id),
              code: existing.code,
              name: existing.name,
            },
          },
        };
      }

      // 5b. Tạo Student
      const student = await this.crmService.create(
        'student',
        {
          code: raw.studentCode!,
          branchId,
          name: raw.studentName!,
          email: raw.email.trim().toLowerCase(),
          birthDate: raw.birthDate ?? null,
          birthDateEstimated: raw.birthDateEstimated ?? false,
          status: StudentStatus.ACTIVE,
          enrollmentDate: raw.enrolledAt ?? null,
        },
        user,
      );
      const studentId = String(student.id);

      // 5c. Tạo Guardian(s) — lỗi không fail toàn bộ
      try {
        if (raw.fatherPhone) {
          await this.crmService.create(
            'studentGuardian',
            {
              studentId,
              name: 'Bố',
              phone: raw.fatherPhone,
              relationship: 'father',
              isPrimary: true,
            },
            user,
          );
        }
        if (raw.motherPhone) {
          await this.crmService.create(
            'studentGuardian',
            {
              studentId,
              name: 'Mẹ',
              phone: raw.motherPhone,
              relationship: 'mother',
              isPrimary: !raw.fatherPhone,
            },
            user,
          );
        }
      } catch (err) {
        this.logger.warn(
          `Guardian insert failed (row ${raw.rowNumber}, sheet ${sheetName}): ${(err as Error).message}`,
        );
      }

      // 5d. Tạo Enrollment
      const enrollment = await this.crmService.create(
        'enrollment',
        {
          studentId,
          classId: classInfo.id,
          enrolledAt: raw.enrolledAt ?? this.todayDate(),
          endedAt: raw.endedAt ?? null,
          status: 'active',
          isCurrent: true,
        },
        user,
      );

      // 5e. Tạo Finance Transaction
      const tuitionFee = raw.tuitionFee ?? 0;
      const paidAmount = raw.paidAmount ?? 0;

      const financeTransaction = await this.crmService.create(
        'financeTransaction',
        {
          code: await this.generateTransactionCode(),
          studentId,
          classId: classInfo.id,
          branchId,
          tuitionFee,
          status: 'debt', // sẽ được recalc sau khi tạo payment
          dueDate: raw.paymentDate ?? raw.enrolledAt ?? this.todayDate(),
          collectorId: collector?.id ?? null,
        },
        user,
      );
      const transactionId = String(financeTransaction.id);

      // 5f. Tạo Payment (nếu đã đóng > 0)
      let paymentId: string | undefined;
      if (paidAmount > 0) {
        const payment = await this.crmService.create(
          'payment',
          {
            transactionId,
            amount: paidAmount,
            method: 'transfer',
            paidAt: raw.paymentDate ?? raw.enrolledAt ?? this.todayDate(),
            status: 'successful',
            externalReference: raw.externalReference ?? null,
            collectorId: collector?.id ?? null,
          },
          user,
        );
        paymentId = String(payment.id);
      }

      return {
        kind: 'created' as const,
        payload: {
          rowNumber: raw.rowNumber,
          sheetName,
          studentId,
          studentCode: raw.studentCode!,
          studentName: raw.studentName!,
          enrollmentId: String(enrollment.id),
          financeTransactionId: transactionId,
          paymentId,
        },
      };
    } catch (err) {
      const message = (err as Error).message ?? 'Unknown error';
      if (err instanceof ConflictException) {
        return {
          kind: 'skipped' as const,
          payload: {
            ...baseSkip,
            reason: 'exists' as const,
            message,
          },
        };
      }
      if (err instanceof NotFoundException) {
        return {
          kind: 'skipped' as const,
          payload: {
            ...baseSkip,
            reason: 'error' as const,
            message,
          },
        };
      }
      this.logger.error(
        `Row ${raw.rowNumber} (sheet ${sheetName}) failed: ${message}`,
        (err as Error).stack,
      );
      return {
        kind: 'skipped' as const,
        payload: {
          ...baseSkip,
          reason: 'error' as const,
          message,
        },
      };
    }
  }

  private async preloadClasses(): Promise<ClassMap> {
    const list = await this.dataSource
      .getRepository(ClassEntity)
      .createQueryBuilder('c')
      .select(['c.id', 'c.code', 'c.startDate', 'c.courseId'])
      .getMany();
    const byCode = new Map<
      string,
      { id: string; startDate: string; courseId: string }
    >();
    for (const c of list) {
      byCode.set(c.code, {
        id: c.id,
        startDate: c.startDate,
        courseId: c.courseId,
      });
    }
    return { byCode };
  }

  private async preloadCourses(): Promise<CourseMap> {
    const list = await this.dataSource
      .getRepository(CourseEntity)
      .createQueryBuilder('c')
      .select(['c.id', 'c.name', 'c.level'])
      .getMany();
    const byLevel = new Map<string, { id: string; name: string }>();
    for (const c of list) {
      if (c.level) {
        // Normalize: "5.5" -> "5.5"; "3" -> "3"
        const key = String(c.level).trim();
        byLevel.set(key, { id: c.id, name: c.name });
      }
    }
    return { byLevel };
  }

  private async preloadStaff(): Promise<StaffMap> {
    const list = await this.dataSource
      .getRepository(StaffEntity)
      .createQueryBuilder('s')
      .select(['s.id', 's.name'])
      .getMany();
    const byName = new Map<string, { id: string }>();
    for (const s of list) {
      byName.set(s.name.trim().toLowerCase(), { id: s.id });
    }
    return { byName };
  }

  private async generateTransactionCode(): Promise<string> {
    // Format: FT-YYYYMMDD-XXXXXX
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const datePart = `${yyyy}${mm}${dd}`;
    const prefix = `FT-${datePart}-`;
    const count = await this.dataSource
      .getRepository('finance_transaction' as never)
      .createQueryBuilder('ft')
      .where('ft.code LIKE :prefix', { prefix: `${prefix}%` })
      .getCount();
    const sequence = String(count + 1).padStart(6, '0');
    return `${prefix}${sequence}`;
  }

  private todayDate(): string {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
}
