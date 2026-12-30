import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { BaseService } from 'src/common/sql/base.service';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BranchEntity } from '../branch/branch.entity';
import { DepartmentEntity } from '../department/department.entity';
import { PositionEntity } from '../position/position.entity';
import { StaffEntity } from '../staff/staff.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { shiftBounds, vnDate } from '../work-shifts/work-shift-time';
import { ShiftReportEntity } from './shift-report.entity';
import { ShiftReportRevisionEntity } from './shift-report-revision.entity';
import { ShiftReportTemplateEntity } from './shift-report-template.entity';
import {
  ShiftReportReviewStatus,
  ShiftReportStatus,
  ShiftReportTemplateStatus,
} from './shift-report.enum';
import {
  SHIFT_REPORT_CONTEXT_MAX_BYTES,
  SHIFT_REPORT_DRAFT_MAX_BYTES,
  SHIFT_REPORT_KPIS,
  SHIFT_REPORT_SHIFTS,
  SHIFT_REPORT_SNAPSHOT_MAX_BYTES,
  SHIFT_REPORT_TEMPLATE_CODE,
  SHIFT_REPORT_TEMPLATE_NAME,
  SHIFT_REPORT_TIMEZONE,
  type ShiftReportKpiGroup,
  type ShiftReportSelfReviewLevel,
  type ShiftReportTaskStatus,
} from './shift-report.constants';
import type {
  ShiftReportAdminQueryDto,
  ShiftReportContentDto,
  ShiftReportInputDto,
  ShiftReportPageQueryDto,
  SubmitShiftReportDto,
  UpdateShiftReportDto,
} from './shift-report.dto';

/** Nội dung báo cáo đã chuẩn hóa: server luôn trả đủ mọi trường. */
export interface ShiftReportContent {
  kpiGroup: ShiftReportKpiGroup;
  tasks: {
    content: string;
    place: string;
    time: string;
    status: ShiftReportTaskStatus;
    result: string;
    collaborator: string;
    note: string;
  }[];
  kpis: Record<string, number>;
  highlightFeedback: string;
  followUps: {
    name: string;
    content: string;
    status: string;
    nextAction: string;
    deadline: string;
    assignee: string;
  }[];
  handover: {
    sale: string;
    cskh: string;
    unfinished: string;
    needReceiver: string;
    deadline: string;
    issues: string;
  };
  nextPlan: string;
  suggestions: string;
  selfReview: {
    level: ShiftReportSelfReviewLevel;
    difficulties: string;
    supportNeeded: string;
  };
}

/** Ảnh chụp danh tính lúc lưu, để tên nhân viên/chi nhánh/phòng ban/ca vẫn đúng về sau. */
interface ShiftReportContext {
  schemaVersion: 1;
  staff: {
    id: string;
    code: string;
    name: string;
    phone: string;
    position: string;
  };
  branch: { id: string; name: string };
  department: { id: string; name: string };
  shift: { code: string; name: string; start: string; end: string };
}

const NOT_FOUND = 'Không tìm thấy báo cáo cuối ca.';
const DUPLICATE =
  'Bạn đã có báo cáo cuối ca cho ngày và ca này. Hãy mở báo cáo đó để sửa thay vì tạo mới.';
const STALE =
  'Báo cáo đã được cập nhật ở nơi khác. Tải lại báo cáo trước khi lưu.';
const LOCKED = 'Báo cáo đã gửi, không thể sửa hoặc gửi lại.';
const DUPLICATE_CONSTRAINT = 'uq_shift_report_staff_date_shift';

const sha256 = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

/** Số byte của `jsonb::text` (PostgreSQL thêm khoảng trắng sau ':' và ','), dùng để báo lỗi trước CHECK của DB. */
function jsonbTextBytes(value: unknown): number {
  if (Array.isArray(value))
    return (
      2 +
      value.reduce<number>((sum, item) => sum + jsonbTextBytes(item), 0) +
      Math.max(0, value.length - 1) * 2
    );
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    return (
      2 +
      entries.reduce(
        (sum, [key, item]) =>
          sum +
          Buffer.byteLength(JSON.stringify(key)) +
          2 +
          jsonbTextBytes(item),
        0,
      ) +
      Math.max(0, entries.length - 1) * 2
    );
  }
  return Buffer.byteLength(JSON.stringify(value) ?? 'null');
}

/** Ngày lịch hợp lệ dạng YYYY-MM-DD (loại 2026-02-30). */
const isCalendarDate = (value: string) => {
  const ms = Date.parse(`${value}T00:00:00Z`);
  return (
    Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value
  );
};

function isDuplicateShift(error: unknown) {
  if (!(error instanceof QueryFailedError)) return false;
  const driver = error.driverError as { code?: string; constraint?: string };
  return (
    driver?.code === '23505' &&
    (!driver.constraint || driver.constraint === DUPLICATE_CONSTRAINT)
  );
}

/** Nhóm KPI mặc định: Sale nếu tên phòng ban hoặc vị trí có 'sale' / 'kinh doanh'. */
export function defaultKpiGroup(
  ...names: (string | null | undefined)[]
): ShiftReportKpiGroup {
  return names.some((name) =>
    /sale|kinh doanh/.test(
      (name ?? '').normalize('NFC').toLocaleLowerCase('vi'),
    ),
  )
    ? 'sale'
    : 'cskh';
}

/**
 * Báo cáo cuối ca: nhân viên tạo/sửa nháp và gửi (khóa sửa); admin chỉ xem báo cáo đã gửi.
 * Mọi ghi chạy trong transaction và qua `save` để `ShiftReportIntegritySubscriber` kiểm tra.
 */
@Injectable()
export class ShiftReportService extends BaseService {
  constructor(private readonly db: DataSource) {
    super();
  }

  /**
   * Nhân viên đang đăng nhập: danh tính và cơ sở lấy từ JWT + tài khoản, không nhận từ client.
   * Cùng điều kiện với `WorkShiftsService.resolveSelfStaff` (quản trị viên/học viên/giáo viên không nộp).
   */
  private async resolveSelfStaff(manager: EntityManager, user: JwtPayload) {
    const account = user.branchId
      ? await manager
          .getRepository(UserAccountEntity)
          .findOneBy({ id: user.userId })
      : null;
    const staff = account?.staffId
      ? await manager
          .getRepository(StaffEntity)
          .findOneBy({ id: account.staffId })
      : null;
    if (
      !staff ||
      staff.deletedAt ||
      staff.branchId !== user.branchId ||
      ['ADMIN', 'SUPER_ADMIN', 'STUDENT', 'TEACHER'].includes(
        String(staff.type).trim().toUpperCase(),
      )
    )
      throw new ForbiddenException(
        'Tài khoản chưa được gắn với nhân viên của cơ sở.',
      );
    return staff;
  }

  private async positionName(manager: EntityManager, staff: StaffEntity) {
    if (!staff.positionId) return '';
    const position = await manager
      .getRepository(PositionEntity)
      .findOneBy({ id: staff.positionId });
    return position?.name ?? '';
  }

  /** Danh mục cho form nhập báo cáo của nhân viên. */
  async options(user: JwtPayload) {
    const manager = this.db.manager;
    const staff = await this.resolveSelfStaff(manager, user);
    const branch = await manager
      .getRepository(BranchEntity)
      .findOneBy({ id: staff.branchId });
    const department = staff.departmentId
      ? await manager
          .getRepository(DepartmentEntity)
          .findOneBy({ id: staff.departmentId })
      : null;
    const position = await this.positionName(manager, staff);
    const departments = await manager
      .getRepository(DepartmentEntity)
      .createQueryBuilder('department')
      .select(['department.id', 'department.name'])
      .where('LOWER(department.status) = :status', { status: 'active' })
      .orderBy('department.name', 'ASC')
      .getMany();
    return {
      staff: {
        id: staff.id,
        name: staff.name,
        phone: staff.phone ?? '',
        position,
      },
      branch: { id: staff.branchId, name: branch?.name ?? '' },
      department: department
        ? { id: department.id, name: department.name }
        : null,
      departments: departments.map(({ id, name }) => ({ id, name })),
      defaultKpiGroup: defaultKpiGroup(department?.name, position),
      today: vnDate(Date.now()),
      shifts: SHIFT_REPORT_SHIFTS.map((shift) => ({ ...shift })),
    };
  }

  /** Báo cáo của chính nhân viên (cả nháp), mới nhất trước; phân trang trong DB. */
  async listMine(user: JwtPayload, query: ShiftReportPageQueryDto) {
    const page = query.page ?? 1,
      size = query.size ?? 20;
    const manager = this.db.manager;
    const staff = await this.resolveSelfStaff(manager, user);
    const [rows, total] = await manager
      .getRepository(ShiftReportEntity)
      .createQueryBuilder('report')
      .where('report.scopeBranchId = :branchId', { branchId: staff.branchId })
      .andWhere('report.ownerStaffId = :staffId', { staffId: staff.id })
      .andWhere('report.ownerUserId = :userId', { userId: user.userId })
      .orderBy('report.workDate', 'DESC')
      .addOrderBy('report.periodStartAt', 'DESC')
      .addOrderBy('report.id', 'DESC')
      .offset((page - 1) * size)
      .limit(size)
      .getManyAndCount();
    return {
      items: rows.map((row) => this.summary(row)),
      total,
      page,
      size,
    };
  }

  async findMine(user: JwtPayload, id: string) {
    const manager = this.db.manager;
    const staff = await this.resolveSelfStaff(manager, user);
    return this.detail(await this.ownReport(manager, staff, user, id));
  }

  /** Tạo nháp; phòng ban lấy từ hồ sơ nhân viên, chỉ nhận từ client khi nhân viên chưa có phòng ban. */
  async createMine(user: JwtPayload, dto: ShiftReportInputDto) {
    this.assertSchedule(dto);
    const content = this.normalizeContent(dto.content);
    return this.write(async (manager) => {
      const staff = await this.resolveSelfStaff(manager, user);
      const departmentId = staff.departmentId || dto.departmentId;
      if (!departmentId)
        throw new BadRequestException(
          'Bạn chưa thuộc phòng ban nào. Vui lòng chọn phòng ban cho báo cáo.',
        );
      const department = await manager
        .getRepository(DepartmentEntity)
        .findOneBy({ id: departmentId });
      if (
        !department ||
        // Phòng ban tự chọn phải đang hoạt động; phòng ban trong hồ sơ luôn được dùng.
        (!staff.departmentId &&
          String(department.status).toLowerCase() !== 'active')
      )
        throw new BadRequestException('Phòng ban không tồn tại.');
      await this.assertShiftAvailable(manager, staff, dto);
      const template = await this.ensureTemplate(
        manager,
        user,
        staff.branchId,
        department.id,
      );
      const repo = manager.getRepository(ShiftReportEntity);
      const saved = await repo.save(
        repo.create({
          scopeBranchId: staff.branchId,
          ownerStaffId: staff.id,
          ownerUserId: user.userId,
          departmentId: department.id,
          templateId: template.id,
          ...(await this.dimensions(manager, staff, department, dto, content)),
          status: ShiftReportStatus.DRAFT,
          version: 1,
          submissionNo: 0,
          lastSubmittedAt: null,
          createdBy: user.userId,
          updatedBy: user.userId,
        }),
      );
      return this.detail(saved);
    });
  }

  /** Sửa nháp (khóa lạc quan theo `version`); phòng ban giữ nguyên như lúc tạo. */
  async updateMine(user: JwtPayload, id: string, dto: UpdateShiftReportDto) {
    this.assertSchedule(dto);
    const content = this.normalizeContent(dto.content);
    return this.write(async (manager) => {
      const staff = await this.resolveSelfStaff(manager, user);
      const report = await this.ownReport(manager, staff, user, id, true);
      this.assertEditable(report, dto.version);
      if (
        report.workDate !== dto.workDate ||
        report.shiftCode !== dto.shiftCode
      )
        await this.assertShiftAvailable(manager, staff, dto, report.id);
      const department = await manager
        .getRepository(DepartmentEntity)
        .findOneBy({ id: report.departmentId });
      const previous = report.contextSnapshot as unknown as ShiftReportContext;
      Object.assign(
        report,
        await this.dimensions(
          manager,
          staff,
          department ?? {
            id: report.departmentId,
            name: previous.department?.name ?? '',
          },
          dto,
          content,
        ),
        { version: report.version + 1, updatedBy: user.userId },
      );
      return this.detail(
        await manager.getRepository(ShiftReportEntity).save(report),
      );
    });
  }

  /**
   * Gửi báo cáo: tạo revision (ảnh chụp bất biến) trước, rồi chuyển header sang `submitted`
   * với cùng một mốc thời gian, trong cùng transaction.
   */
  async submitMine(user: JwtPayload, id: string, dto: SubmitShiftReportDto) {
    return this.write(async (manager) => {
      const staff = await this.resolveSelfStaff(manager, user);
      const report = await this.ownReport(manager, staff, user, id, true);
      this.assertEditable(report, dto.version);
      const content = this.content(report);
      if (!content.tasks.length)
        throw new BadRequestException(
          'Cần nhập ít nhất một công việc trước khi gửi báo cáo.',
        );
      const submittedAt = new Date();
      const revisionNo = report.submissionNo + 1;
      const snapshot = {
        schemaVersion: 1,
        reportId: report.id,
        revisionNo,
        workDate: report.workDate,
        shiftCode: report.shiftCode,
        timezone: report.timezone,
        periodStartAt: new Date(report.periodStartAt).toISOString(),
        periodEndAt: new Date(report.periodEndAt).toISOString(),
        context: report.contextSnapshot,
        content,
      };
      if (jsonbTextBytes(snapshot) > SHIFT_REPORT_SNAPSHOT_MAX_BYTES)
        throw new BadRequestException('Báo cáo quá lớn, vui lòng rút gọn.');
      const revisions = manager.getRepository(ShiftReportRevisionEntity);
      await revisions.save(
        revisions.create({
          scopeBranchId: report.scopeBranchId,
          reportId: report.id,
          revisionNo,
          submittedFromVersion: report.version,
          submitRequestId: randomUUID(),
          submittedByUserId: report.ownerUserId,
          submittedAt,
          snapshot,
          snapshotHash: sha256(snapshot),
          reviewStatus: ShiftReportReviewStatus.PENDING,
          createdBy: user.userId,
          updatedBy: user.userId,
        }),
      );
      Object.assign(report, {
        status: ShiftReportStatus.SUBMITTED,
        submissionNo: revisionNo,
        version: report.version + 1,
        lastSubmittedAt: submittedAt,
        updatedBy: user.userId,
      });
      return this.detail(
        await manager.getRepository(ShiftReportEntity).save(report),
      );
    });
  }

  /**
   * Danh sách báo cáo đã gửi cho admin (không bao giờ trả nháp). Admin chi nhánh chỉ thấy
   * chi nhánh của mình (thêm RLS); super admin xem mọi chi nhánh.
   */
  async listBranch(user: JwtPayload, query: ShiftReportAdminQueryDto) {
    const page = query.page ?? 1,
      size = query.size ?? 20;
    for (const date of [query.from, query.to])
      if (date && !isCalendarDate(date))
        throw new BadRequestException('Ngày lọc không hợp lệ.');
    if (query.from && query.to && query.from > query.to)
      throw new BadRequestException(
        'Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.',
      );
    const scope = this.adminScope(user, query.branchId);
    const builder = this.db
      .getRepository(ShiftReportEntity)
      .createQueryBuilder('report')
      .innerJoin('report.ownerStaff', 'staff')
      .where('report.status <> :draft', { draft: ShiftReportStatus.DRAFT });
    if (scope)
      builder.andWhere('report.scopeBranchId = :branchId', { branchId: scope });
    if (query.departmentId)
      builder.andWhere('report.departmentId = :departmentId', {
        departmentId: query.departmentId,
      });
    if (query.from)
      builder.andWhere('report.workDate >= :from', { from: query.from });
    if (query.to) builder.andWhere('report.workDate <= :to', { to: query.to });
    const keyword = query.search?.trim();
    if (keyword)
      builder.andWhere('(staff.name ILIKE :term OR staff.code ILIKE :term)', {
        term: `%${keyword.replace(/[\\%_]/g, '\\$&')}%`,
      });
    const [rows, total] = await builder
      .orderBy('report.workDate', 'DESC')
      .addOrderBy('report.lastSubmittedAt', 'DESC')
      .addOrderBy('report.id', 'DESC')
      .offset((page - 1) * size)
      .limit(size)
      .getManyAndCount();
    return {
      items: rows.map((row) => this.summary(row)),
      total,
      page,
      size,
    };
  }

  async findBranch(user: JwtPayload, id: string) {
    const scope = this.adminScope(user);
    const builder = this.db
      .getRepository(ShiftReportEntity)
      .createQueryBuilder('report')
      .where('report.id = :id', { id })
      .andWhere('report.status <> :draft', { draft: ShiftReportStatus.DRAFT });
    if (scope)
      builder.andWhere('report.scopeBranchId = :branchId', { branchId: scope });
    const report = await builder.getOne();
    if (!report) throw new NotFoundException(NOT_FOUND);
    return this.detail(report);
  }

  /** null = không giới hạn chi nhánh (super admin); ngược lại là chi nhánh của tài khoản. */
  private adminScope(user: JwtPayload, branchId?: string) {
    if (user.userType === UserType.SUPER_ADMIN) return branchId ?? null;
    if (!user.branchId)
      throw new ForbiddenException('Tài khoản chưa được gắn chi nhánh.');
    if (branchId && branchId !== user.branchId)
      throw new ForbiddenException(
        'Chỉ được xem báo cáo cuối ca của cơ sở mình.',
      );
    return user.branchId;
  }

  private async write<T>(work: (manager: EntityManager) => Promise<T>) {
    try {
      return await this.db.transaction(work);
    } catch (error) {
      // Hai request cùng tạo một ngày + ca: request sau nhận 409 thay vì lỗi DB.
      if (isDuplicateShift(error)) throw new ConflictException(DUPLICATE);
      throw error;
    }
  }

  private async ownReport(
    manager: EntityManager,
    staff: StaffEntity,
    user: JwtPayload,
    id: string,
    lock = false,
  ) {
    const report = await manager.getRepository(ShiftReportEntity).findOne({
      where: {
        id,
        scopeBranchId: staff.branchId,
        ownerStaffId: staff.id,
        ownerUserId: user.userId,
      },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!report) throw new NotFoundException(NOT_FOUND);
    return report;
  }

  private assertEditable(report: ShiftReportEntity, version: number) {
    if (report.status !== ShiftReportStatus.DRAFT)
      throw new ConflictException(LOCKED);
    if (report.version !== version) throw new ConflictException(STALE);
  }

  private assertSchedule(dto: ShiftReportInputDto) {
    if (!isCalendarDate(dto.workDate))
      throw new BadRequestException('Ngày làm việc không hợp lệ.');
    if (!SHIFT_REPORT_SHIFTS.some((shift) => shift.code === dto.shiftCode))
      throw new BadRequestException('Mã ca không hợp lệ.');
  }

  private async assertShiftAvailable(
    manager: EntityManager,
    staff: StaffEntity,
    dto: ShiftReportInputDto,
    exceptId?: string,
  ) {
    const existing = await manager.getRepository(ShiftReportEntity).findOne({
      select: { id: true },
      where: {
        scopeBranchId: staff.branchId,
        ownerStaffId: staff.id,
        workDate: dto.workDate,
        shiftCode: dto.shiftCode,
      },
    });
    if (existing && existing.id !== exceptId)
      throw new ConflictException(DUPLICATE);
  }

  /**
   * Mẫu published theo (chi nhánh, phòng ban); tự tạo khi chưa có. Insert chạy trong savepoint:
   * request đồng thời vi phạm unique chỉ hoàn tác savepoint rồi đọc lại bản đã được tạo.
   */
  private async ensureTemplate(
    manager: EntityManager,
    user: JwtPayload,
    branchId: string,
    departmentId: string,
  ) {
    const repo = manager.getRepository(ShiftReportTemplateEntity);
    const scope = {
      scopeBranchId: branchId,
      departmentId,
      code: SHIFT_REPORT_TEMPLATE_CODE,
    };
    const published = () =>
      repo.findOneBy({ ...scope, status: ShiftReportTemplateStatus.PUBLISHED });
    const existing = await published();
    if (existing) return existing;
    // Bản đầu tiên là version 1; nếu đã có bản retired thì dùng version kế tiếp.
    const latest = await repo.findOne({
      select: { id: true, version: true },
      where: scope,
      order: { version: 'DESC' },
    });
    const definition = { schemaVersion: 1 };
    try {
      return await manager.transaction(async (inner) => {
        const templates = inner.getRepository(ShiftReportTemplateEntity);
        return templates.save(
          templates.create({
            ...scope,
            version: (latest?.version ?? 0) + 1,
            lockVersion: 1,
            name: SHIFT_REPORT_TEMPLATE_NAME,
            status: ShiftReportTemplateStatus.PUBLISHED,
            definition,
            publishedAt: new Date(),
            definitionHash: sha256(definition),
            createdBy: user.userId,
            updatedBy: user.userId,
          }),
        );
      });
    } catch (error) {
      const driver =
        error instanceof QueryFailedError
          ? (error.driverError as { code?: string })
          : undefined;
      if (driver?.code !== '23505') throw error;
    }
    const created = await published();
    if (!created)
      throw new ConflictException(
        'Không khởi tạo được mẫu báo cáo cuối ca. Vui lòng thử lại.',
      );
    return created;
  }

  /** Ngày/ca/giờ, ảnh chụp ngữ cảnh và nội dung nháp; kiểm tra kích thước trước CHECK của DB. */
  private async dimensions(
    manager: EntityManager,
    staff: StaffEntity,
    department: { id: string; name: string },
    dto: ShiftReportInputDto,
    content: ShiftReportContent,
  ) {
    const shift = SHIFT_REPORT_SHIFTS.find((s) => s.code === dto.shiftCode)!;
    const branch = await manager
      .getRepository(BranchEntity)
      .findOneBy({ id: staff.branchId });
    const contextSnapshot: ShiftReportContext = {
      schemaVersion: 1,
      staff: {
        id: staff.id,
        code: staff.code,
        name: staff.name,
        phone: staff.phone ?? '',
        position: await this.positionName(manager, staff),
      },
      branch: { id: staff.branchId, name: branch?.name ?? '' },
      department: { id: department.id, name: department.name },
      shift: {
        code: shift.code,
        name: shift.name,
        start: dto.start,
        end: dto.end,
      },
    };
    const draftPayload = { schemaVersion: 1, ...content };
    if (jsonbTextBytes(draftPayload) > SHIFT_REPORT_DRAFT_MAX_BYTES)
      throw new BadRequestException(
        'Nội dung báo cáo vượt quá 64 KB. Vui lòng rút gọn nội dung.',
      );
    if (jsonbTextBytes(contextSnapshot) > SHIFT_REPORT_CONTEXT_MAX_BYTES)
      throw new BadRequestException(
        'Thông tin nhân viên/phòng ban quá dài để lưu báo cáo.',
      );
    // Giờ +07:00; giờ kết thúc <= giờ bắt đầu nghĩa là kết thúc ngày hôm sau.
    const period = shiftBounds({
      date: dto.workDate,
      start: dto.start,
      end: dto.end,
    });
    return {
      workDate: dto.workDate,
      shiftCode: dto.shiftCode,
      timezone: SHIFT_REPORT_TIMEZONE,
      periodStartAt: new Date(period.start),
      periodEndAt: new Date(period.end),
      contextSnapshot: contextSnapshot as unknown as Record<string, unknown>,
      draftPayload: draftPayload as unknown as Record<string, unknown>,
    };
  }

  /** Chuẩn hóa nội dung: trim, điền '' cho trường bỏ trống, KPI đúng nhóm và là số nguyên >= 0. */
  private normalizeContent(dto: ShiftReportContentDto): ShiftReportContent {
    // PostgreSQL jsonb không lưu được ký tự NUL.
    const text = (value?: string | null) =>
      (value ?? '').replaceAll('\0', '').trim();
    const group = dto.kpiGroup;
    const labels = SHIFT_REPORT_KPIS[group];
    if (!labels) throw new BadRequestException('Nhóm KPI không hợp lệ.');
    const kpis: Record<string, number> = {};
    for (const [key, value] of Object.entries(dto.kpis ?? {})) {
      if (!Object.prototype.hasOwnProperty.call(labels, key))
        throw new BadRequestException(
          `Chỉ số "${key}" không thuộc nhóm KPI ${group === 'sale' ? 'Sale' : 'CSKH'}.`,
        );
      if (
        typeof value !== 'number' ||
        !Number.isSafeInteger(value) ||
        value < 0
      )
        throw new BadRequestException(
          `${labels[key]} phải là số nguyên lớn hơn hoặc bằng 0.`,
        );
      kpis[key] = value;
    }
    const tasks = (dto.tasks ?? []).map((task, index) => {
      const content = text(task.content);
      if (!content)
        throw new BadRequestException(
          `Công việc thứ ${index + 1}: nội dung là bắt buộc.`,
        );
      return {
        content,
        place: text(task.place),
        time: text(task.time),
        status: task.status ?? 'todo',
        result: text(task.result),
        collaborator: text(task.collaborator),
        note: text(task.note),
      };
    });
    const followUps = (dto.followUps ?? []).map((item, index) => {
      const name = text(item.name);
      if (!name)
        throw new BadRequestException(
          `Trường hợp theo dõi thứ ${index + 1}: tên là bắt buộc.`,
        );
      const deadline = text(item.deadline);
      if (deadline && !isCalendarDate(deadline))
        throw new BadRequestException(
          `Trường hợp theo dõi thứ ${index + 1}: hạn xử lý không hợp lệ.`,
        );
      return {
        name,
        content: text(item.content),
        status: text(item.status),
        nextAction: text(item.nextAction),
        deadline,
        assignee: text(item.assignee),
      };
    });
    const handover = dto.handover ?? {};
    const selfReview = dto.selfReview ?? {};
    return {
      kpiGroup: group,
      tasks,
      kpis,
      highlightFeedback: text(dto.highlightFeedback),
      followUps,
      handover: {
        sale: text(handover.sale),
        cskh: text(handover.cskh),
        unfinished: text(handover.unfinished),
        needReceiver: text(handover.needReceiver),
        deadline: text(handover.deadline),
        issues: text(handover.issues),
      },
      nextPlan: text(dto.nextPlan),
      suggestions: text(dto.suggestions),
      selfReview: {
        level: selfReview.level ?? '',
        difficulties: text(selfReview.difficulties),
        supportNeeded: text(selfReview.supportNeeded),
      },
    };
  }

  private content(report: ShiftReportEntity): ShiftReportContent {
    const content = { ...report.draftPayload };
    delete content.schemaVersion;
    return content as unknown as ShiftReportContent;
  }

  private summary(report: ShiftReportEntity) {
    const context = report.contextSnapshot as unknown as ShiftReportContext;
    const content = this.content(report);
    const tasks = Array.isArray(content.tasks) ? content.tasks : [];
    return {
      id: report.id,
      workDate: report.workDate,
      shiftCode: report.shiftCode,
      shiftName:
        context.shift?.name ??
        SHIFT_REPORT_SHIFTS.find((s) => s.code === report.shiftCode)?.name ??
        report.shiftCode,
      start: context.shift?.start ?? '',
      end: context.shift?.end ?? '',
      status: report.status,
      version: report.version,
      submittedAt: report.lastSubmittedAt
        ? new Date(report.lastSubmittedAt).toISOString()
        : null,
      staff: {
        id: report.ownerStaffId,
        name: context.staff?.name ?? '',
        code: context.staff?.code ?? '',
      },
      branch: {
        id: report.scopeBranchId,
        name: context.branch?.name ?? '',
      },
      department: {
        id: report.departmentId,
        name: context.department?.name ?? '',
      },
      kpiGroup: content.kpiGroup,
      taskCount: tasks.length,
      doneCount: tasks.filter((task) => task.status === 'done').length,
    };
  }

  private detail(report: ShiftReportEntity) {
    const summary = this.summary(report);
    const context = report.contextSnapshot as unknown as ShiftReportContext;
    return {
      ...summary,
      staff: {
        ...summary.staff,
        phone: context.staff?.phone ?? '',
        position: context.staff?.position ?? '',
      },
      content: this.content(report),
    };
  }
}
