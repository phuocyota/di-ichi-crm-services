import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { Between, DataSource, EntityManager, In, IsNull, Not } from 'typeorm';
import { hash } from 'bcryptjs';
import { BaseService } from 'src/common/sql/base.service';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BranchEntity } from '../branch/branch.entity';
import {
  HRM_EMPLOYEE_DRAFT_KIND,
  WorkspaceRecordEntity,
} from '../workspace/workspace-record.entity';
import { DepartmentEntity } from '../department/department.entity';
import { DepartmentService } from '../department/department.service';
import { AuditLogEntity } from '../audit-log/audit-log.entity';
import {
  GetWorkShiftsDto,
  SaveWorkShiftsDto,
  WorkShiftDto,
} from './work-shifts.dto';
import { StaffEntity } from '../staff/staff.entity';
import { StaffService } from '../staff/staff.service';
import { StudentEntity } from '../student/student.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { AccountProvisioningService } from '../user-account/account-provisioning.service';
import { UserRoleEntity } from '../user-role/user-role.entity';
import { RoleEntity } from '../role/role.entity';
import { PositionEntity } from '../position/position.entity';
import { classifyWorkEmployee, isSchedulableStaff } from './work-employee-type';
import {
  ATTENDANCE_REASON_MAX,
  earlyCheckOutMinutes,
  lateCheckInMinutes,
  selfCheckInWindow,
  vnDate,
  vnTimestamp,
} from './work-shift-time';
import { WorkAttendanceCheckEntity } from './work-attendance-check.entity';
import type { CorrectAttendanceCheckDto } from './work-attendance-check.dto';
import { randomBytes, randomUUID } from 'node:crypto';
import type { WorkRosterDto } from './work-roster.dto';
import {
  hasGlobalRole,
  hasRolePermission,
} from '../permission/role-permission.query';
import {
  SUPER_HRM_ROLE,
  WORK_SHIFT_ASSIGN_PERMISSION,
  WORK_SHIFT_ATTENDANCE_CORRECT_PERMISSION,
  WORK_SHIFT_DIRECTORY_READ_PERMISSION,
  WORK_SHIFT_EMPLOYEE_CREATE_PERMISSION,
  WORK_SHIFT_EMPLOYEE_UPDATE_PERMISSION,
  WORK_SHIFT_EMPLOYEE_DELETE_PERMISSION,
  WORK_SHIFT_EMPLOYEE_ROLE,
  WORK_SHIFT_READ_PERMISSION,
  WORK_SHIFT_TEACHER_MANAGE_PERMISSION,
  WORK_SHIFT_CLASS_SCHEDULE_READ_PERMISSION,
} from './work-shift.permissions';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { duplicateKeyConflict, duplicateKeyInfo } from './duplicate-key';
import {
  isRetiredAccountEmail,
  retiredAccountEmail,
} from '../user-account/retired-account-email';
import {
  describeOwner,
  findStaffIdentityOwners,
  identityConflict,
} from './staff-identity-owner';
import { ScheduleStatus } from '../schedule/schedule.enum';
import { SpecialtyEntity } from '../specialty/specialty.entity';
import type {
  CreateWorkTeacherDto,
  UpdateWorkTeacherDto,
  WorkClassScheduleQueryDto,
} from './work-hrm-staff.dto';
import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
import { LocalFileStorageService } from 'src/common/services/local-file-storage.service';
import { detectImageMime } from 'src/common/utils/image-signature';
import { FileObjectEntity } from '../file-object/file-object.entity';
import {
  CreateWorkEmployeeDto,
  type UpdateWorkEmployeeDto,
} from './create-work-employee.dto';
import type { SaveWorkDepartmentDto } from './work-department.dto';
import {
  WorkDirectoryKind,
  type WorkDirectoryQueryDto,
} from './work-directory.dto';
import {
  AssignEmployeeShiftsDto,
  CreateDayOffDto,
  DeleteDayOffQueryDto,
  ReplaceWorkPersonDto,
  SwapWorkShiftDto,
} from './work-roster-actions.dto';
import {
  emptyRoster,
  WorkRosterService,
  type WorkRosterSnapshot,
} from './work-roster.service';

const kind = 'work-shifts';
/** Giới hạn ảnh chụp khi tự check-in (client đã nén JPEG trước khi gửi). */
export const CHECK_IN_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_KEY_PREFIX = 'work-shift/';
/** Thư mục riêng tư (không public) chứa ảnh check-in, đọc lại khi mỗi request cần. */
const photoDirectory = () =>
  process.env.WORK_SHIFT_PHOTO_DIR || './private-uploads/work-shift';
/** Ảnh check-in nhận từ multipart (`FileInterceptor`, lưu tạm trong bộ nhớ). */
export type CheckInPhotoUpload = { buffer: Buffer; size: number };
type CheckInPhoto = {
  id: string;
  key: string;
  mimeType: string;
  size: number;
};
const defaults = (branchId: string): WorkShiftDto[] => [
  { id: `${branchId}-morning`, name: 'Ca sáng', start: '07:30', end: '13:30' },
  { id: `${branchId}-evening`, name: 'Ca tối', start: '13:30', end: '20:00' },
];
type Snapshot = {
  branchId: string;
  revision: number;
  saved: boolean;
  shifts: WorkShiftDto[];
  roster: WorkRosterSnapshot;
  canAssign?: boolean;
  view?: {
    fromDate?: string;
    toDate?: string;
    search: string;
    assignmentIds: string[];
    personIds?: string[];
  };
};

@Injectable()
export class WorkShiftsService extends BaseService {
  private readonly logger = new Logger(WorkShiftsService.name);
  constructor(
    private readonly db: DataSource,
    private readonly roster: WorkRosterService,
    private readonly transactions: BranchTransactionService,
    private readonly staffService: StaffService,
    private readonly departmentService: DepartmentService,
    private readonly accounts: AccountProvisioningService,
    private readonly storage: LocalFileStorageService,
  ) {
    super();
  }
  /**
   * `read`: quản trị viên của cơ sở hoặc người có quyền xem/phân lịch.
   * `assign`: chỉ người được cấp `workShift.assign` qua vai trò (HRM); quản trị viên không được bỏ qua.
   */
  private async authorize(
    user: JwtPayload,
    branchId: string,
    mode: 'read' | 'assign',
  ) {
    if (!this.isSuperHrm() && (!user.branchId || user.branchId !== branchId))
      throw new ForbiddenException(
        'Chỉ được xem hoặc phân lịch ca làm của cơ sở mình.',
      );
    const canAssign = await this.permitted(user, WORK_SHIFT_ASSIGN_PERMISSION);
    if (mode === 'assign' && !canAssign)
      throw new ForbiddenException(
        'Chỉ nhân sự được cấp quyền phân lịch (HRM) mới được thay đổi lịch làm việc. Quản trị viên chỉ được xem.',
      );
    if (
      mode === 'read' &&
      !canAssign &&
      !isAdministrator(user.userType) &&
      !(await this.permitted(user, WORK_SHIFT_READ_PERMISSION))
    )
      throw new ForbiddenException('Bạn không có quyền xem phân lịch ca làm.');
    return canAssign;
  }
  /**
   * super_hrm: vai trò đã được `BranchScopeInterceptor` xác minh trước khi mở transaction, vì dưới RLS
   * (nhất là ở chi nhánh đích) không đọc được vai trò toàn cục và gán vai trò của tài khoản.
   */
  private isSuperHrm() {
    return this.transactions.hasGrant(SUPER_HRM_ROLE.code);
  }
  private async permitted(user: JwtPayload, code: string) {
    if (this.isSuperHrm() && SUPER_HRM_ROLE.permissions.includes(code))
      return true;
    return hasRolePermission(this.db, user.userId, code);
  }
  private listBranchOptions(rows: BranchEntity[]) {
    return rows
      .map(({ id, code, name }) => ({ id, code, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }

  /**
   * Các cơ sở tài khoản được phân lịch trên HRM: super_hrm thấy mọi cơ sở, người khác chỉ cơ sở của mình.
   */
  async branches(user: JwtPayload) {
    // super_hrm: interceptor chạy handler này ngoài phạm vi chi nhánh (`CrossBranchScope` không param).
    const allBranches = await hasGlobalRole(
      this.db,
      user.userId,
      SUPER_HRM_ROLE.code,
    );
    if (!allBranches && !user.branchId)
      throw new ForbiddenException('Tài khoản chưa được gắn chi nhánh');
    const rows = allBranches
      ? await this.db.getRepository(BranchEntity).find()
      : await this.db.getRepository(BranchEntity).findBy({ id: user.branchId });
    return {
      // Tài khoản SUPER_HRM không gắn chi nhánh: null.
      homeBranchId: user.branchId ?? null,
      allBranches,
      branches: this.listBranchOptions(rows),
    };
  }
  async employeeBranches(user: JwtPayload) {
    await this.authorizeEmployeeCreate(user);
    // Nhân sự HRM chỉ tạo nhân viên ở chi nhánh của mình.
    const repo = this.db.getRepository(BranchEntity);
    return this.listBranchOptions(
      user.userType === UserType.HRM
        ? await repo.findBy({ id: user.branchId })
        : await repo.find(),
    );
  }
  private async branch(manager: EntityManager, branchId: string, lock = false) {
    const branch = await manager.getRepository(BranchEntity).findOne({
      where: { id: branchId },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!branch) throw new NotFoundException('Cơ sở không tồn tại.');
  }
  private async read(manager: EntityManager, branchId: string) {
    return manager
      .getRepository(WorkspaceRecordEntity)
      .findOneBy({ kind, scopeBranchId: branchId });
  }
  private response(
    branchId: string,
    row: WorkspaceRecordEntity | null,
  ): Snapshot {
    if (!row)
      return {
        branchId,
        revision: 0,
        saved: false,
        shifts: defaults(branchId),
        roster: emptyRoster(),
      };
    return {
      branchId,
      revision: row.content.revision as number,
      saved: true,
      shifts: row.content.shifts as WorkShiftDto[],
      roster: (row.content.roster as WorkRosterSnapshot) || emptyRoster(),
    };
  }
  async snapshot(
    user: JwtPayload,
    branchId: string,
    query: GetWorkShiftsDto = {},
  ) {
    const canAssign = await this.authorize(user, branchId, 'read');
    for (const date of [query.fromDate, query.toDate]) {
      if (
        date &&
        (!Number.isFinite(Date.parse(date)) ||
          new Date(date).toISOString().slice(0, 10) !== date)
      )
        throw new BadRequestException('Ngày lọc không hợp lệ.');
    }
    if (query.fromDate && query.toDate && query.fromDate > query.toDate)
      throw new BadRequestException(
        'Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.',
      );
    await this.branch(this.db.manager, branchId);
    const snapshot = {
      ...this.response(branchId, await this.read(this.db.manager, branchId)),
      canAssign,
    };
    if (query.fromDate || query.toDate || query.search !== undefined) {
      const search = query.search?.trim() || '';
      const normalize = (value: string) =>
        value
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/gi, 'd')
          .toLocaleLowerCase('vi');
      const people = search
        ? (
            await this.db.getRepository(StaffEntity).findBy({ branchId })
          ).filter(
            (person) =>
              !person.deletedAt &&
              normalize(person.name).includes(normalize(search)),
          )
        : undefined;
      const personIds = people
        ? new Set(people.map((person) => person.id))
        : undefined;
      // Giữ snapshot đầy đủ để PUT không xóa ca nằm ngoài bộ lọc đang xem.
      snapshot.view = {
        fromDate: query.fromDate,
        toDate: query.toDate,
        search,
        assignmentIds: snapshot.roster.assignments
          .filter(
            (item) =>
              (!query.fromDate || item.date >= query.fromDate) &&
              (!query.toDate || item.date <= query.toDate) &&
              (!personIds || personIds.has(item.personId)),
          )
          .map((item) => item.id),
        ...(personIds ? { personIds: [...personIds] } : {}),
      };
    }
    return snapshot;
  }
  async directory(
    user: JwtPayload,
    branchId: string,
    kind: WorkDirectoryKind,
    { page = 1, size = 10, search, status }: WorkDirectoryQueryDto,
  ) {
    if (!this.isSuperHrm() && user.branchId !== branchId)
      throw new ForbiddenException('Chỉ được xem danh sách của cơ sở mình.');
    if (!(await this.permitted(user, WORK_SHIFT_DIRECTORY_READ_PERMISSION)))
      throw new ForbiddenException('Bạn không có quyền xem danh sách này.');

    const teachers = kind === WorkDirectoryKind.TEACHERS;
    const manager = this.db.manager;
    await this.branch(manager, branchId);
    const query = manager
      .createQueryBuilder(teachers ? StaffEntity : StudentEntity, 'person')
      .select(['person.id', 'person.code', 'person.name', 'person.status'])
      .where('person.branchId = :branchId', { branchId })
      .andWhere('person.deletedAt IS NULL')
      .orderBy('person.name', 'ASC')
      .addOrderBy('person.code', 'ASC')
      .skip((page - 1) * size)
      .take(size);
    // Email/SĐT/chuyên môn chỉ trả cho người quản lý giáo viên (form sửa); người chỉ xem thấy mã, tên, trạng thái.
    const canManage =
      teachers &&
      (await this.permitted(user, WORK_SHIFT_TEACHER_MANAGE_PERMISSION));
    if (teachers)
      query.andWhere('LOWER(person.type) = :type', { type: 'teacher' });
    if (canManage)
      query
        .addSelect(['person.phone', 'person.email', 'person.specialtyId'])
        .leftJoin('person.specialty', 'specialty')
        .addSelect(['specialty.id', 'specialty.name']);
    if (status)
      query.andWhere('LOWER(person.status) = :status', {
        status: status.toLowerCase(),
      });
    const keyword = search?.trim();
    if (keyword) {
      query.andWhere('(person.code ILIKE :term OR person.name ILIKE :term)', {
        term: `%${keyword.replace(/[\\%_]/g, '\\$&')}%`,
      });
    }
    const [data, total] = await query.getManyAndCount();
    if (!teachers) return { page, size, total, data };
    return {
      page,
      size,
      total,
      data,
      canManage,
      canReadClassSchedules: await this.canReadClassSchedules(user),
    };
  }
  /**
   * Danh sách nhân viên CSKH/Sale của cơ sở để phân ca (HRM không đọc được Cài đặt hệ thống).
   * Nhân viên chưa phân loại được chỉ được đếm, không trả về.
   */
  async employees(user: JwtPayload, branchId: string) {
    await this.authorize(user, branchId, 'read');
    await this.branch(this.db.manager, branchId);
    const canCreateEmployee = await this.permitted(
      user,
      WORK_SHIFT_EMPLOYEE_CREATE_PERMISSION,
    );
    const canEditEmployee = await this.permitted(
      user,
      WORK_SHIFT_EMPLOYEE_UPDATE_PERMISSION,
    );
    const canDeleteEmployee = await this.permitted(
      user,
      WORK_SHIFT_EMPLOYEE_DELETE_PERMISSION,
    );
    const manager = this.db.manager;
    const staff = (
      await manager.getRepository(StaffEntity).find({
        where: { branchId },
        relations: { department: true },
      })
    ).filter((person) => !person.deletedAt && isSchedulableStaff(person));
    const staffIds = staff.map((person) => person.id);
    const accounts = staffIds.length
      ? await manager
          .getRepository(UserAccountEntity)
          .findBy({ staffId: In(staffIds) })
      : [];
    const links = accounts.length
      ? (
          await manager.getRepository(UserRoleEntity).find({
            where: { userId: In(accounts.map((account) => account.id)) },
            relations: { role: true },
          })
        ).filter((link) => Boolean(link.role))
      : [];
    const positionIds = [
      ...new Set(staff.map((person) => person.positionId).filter(Boolean)),
    ] as string[];
    const positions = positionIds.length
      ? await manager
          .getRepository(PositionEntity)
          .findBy({ id: In(positionIds) })
      : [];
    let unclassified = 0;
    const employees = staff
      .map((person) => {
        const account = accounts.find(({ staffId }) => staffId === person.id);
        const roles: RoleEntity[] = links
          .filter((link) => link.userId === account?.id)
          .map((link) => link.role);
        const position = positions.find((row) => row.id === person.positionId);
        const employeeTypes = classifyWorkEmployee([
          person.type,
          position?.code,
          position?.name,
          ...roles.flatMap((role) => [role.code, role.name]),
        ]);
        // Hồ sơ HRM mới chưa chọn nhóm. Người phân lịch chọn nhóm của từng ca.
        if (
          !employeeTypes.length &&
          roles.some((role) => role.code === WORK_SHIFT_EMPLOYEE_ROLE.code)
        )
          employeeTypes.push('cskh', 'sale');
        if (!employeeTypes.length) unclassified++;
        return {
          id: person.id,
          code: person.code,
          name: person.name,
          branchId: person.branchId,
          position: position?.name || '',
          department: person.department?.name || '',
          employeeTypes,
          ...(canEditEmployee && {
            editProfile: {
              departmentId: person.departmentId,
              phone: person.phone,
              email: account?.email ?? person.email,
              hasAccount: Boolean(account),
            },
          }),
        };
      })
      .filter((person) => person.employeeTypes.length > 0)
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    return {
      branchId,
      employees,
      unclassified,
      canCreateEmployee,
      canDeleteEmployee,
    };
  }

  async createEmployee(
    user: JwtPayload,
    branchId: string,
    dto: CreateWorkEmployeeDto,
  ) {
    await this.authorizeEmployeeCreate(user);
    return this.employeeTransaction(branchId, async (manager) => {
      await this.branch(manager, branchId, true);
      await this.requireDepartment(manager, dto.departmentId);
      await this.assertNoDuplicateEmployeeDraft(manager, branchId, dto);
      return this.persistEmployee(manager, user, branchId, dto);
    });
  }

  async updateEmployee(
    user: JwtPayload,
    branchId: string,
    id: string,
    dto: UpdateWorkEmployeeDto,
  ) {
    await this.authorize(user, branchId, 'read');
    if (!(await this.permitted(user, WORK_SHIFT_EMPLOYEE_UPDATE_PERMISSION)))
      throw new ForbiddenException('Bạn không có quyền sửa hồ sơ nhân viên.');

    return this.employeeTransaction(branchId, async (manager) => {
      await this.branch(manager, branchId, true);
      const staff = manager.getRepository(StaffEntity);
      const person = await staff.findOne({
        where: { id, branchId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!person || person.deletedAt || !isSchedulableStaff(person))
        throw new NotFoundException(
          'Không tìm thấy nhân viên trong chi nhánh.',
        );

      await this.requireDepartment(manager, dto.departmentId);
      const accounts = manager.getRepository(UserAccountEntity);
      const account = await accounts.findOne({
        where: { staffId: id },
        lock: { mode: 'pessimistic_write' },
      });
      const email = dto.email
        ? this.accounts.accountEmail(dto.email)
        : undefined;
      const changedEmail = email && email !== (account?.email ?? person.email);
      if (changedEmail || dto.code !== person.code)
        await this.assertStaffIdentityAvailable(
          manager,
          branchId,
          dto.code !== person.code ? dto.code : undefined,
          changedEmail ? email : undefined,
          person.id,
        );
      if (changedEmail)
        await this.accounts.assertAccountEmailAvailable(
          manager,
          email,
          account?.id,
        );
      if (changedEmail || dto.code !== person.code)
        await this.assertNoDuplicateEmployeeDraft(manager, branchId, dto);

      const saved = await staff.save({
        ...person,
        code: dto.code,
        name: dto.name,
        departmentId: dto.departmentId,
        phone: dto.phone === undefined ? person.phone : dto.phone || null,
        email: email ?? person.email,
        updatedBy: user.userId,
      });
      if (account && changedEmail) {
        account.email = email;
        account.updatedBy = user.userId;
        await accounts.save(account);
      }
      return { id: saved.id, code: saved.code, name: saved.name };
    });
  }

  /** Cho nhân viên kinh doanh nghỉ việc: không xóa hồ sơ, giữ lịch sử ca và chấm công. */
  async deactivateEmployee(user: JwtPayload, branchId: string, id: string) {
    await this.authorize(user, branchId, 'read');
    if (!(await this.permitted(user, WORK_SHIFT_EMPLOYEE_DELETE_PERMISSION)))
      throw new ForbiddenException(
        'Bạn không có quyền cho nhân viên nghỉ việc.',
      );
    return this.employeeTransaction(branchId, async (manager) => {
      await this.branch(manager, branchId, true);
      const person = await manager.getRepository(StaffEntity).findOne({
        where: { id, branchId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!person || person.deletedAt || !isSchedulableStaff(person))
        throw new NotFoundException(
          'Không tìm thấy nhân viên trong chi nhánh.',
        );
      return this.retireStaff(manager, user, person);
    });
  }

  /** Trạng thái `inactive` + khóa tài khoản và thu hồi mọi phiên đăng nhập. */
  private async retireStaff(
    manager: EntityManager,
    user: JwtPayload,
    person: StaffEntity,
  ) {
    await manager.getRepository(StaffEntity).save({
      ...person,
      status: 'inactive',
      updatedBy: user.userId,
    });
    const accounts = manager.getRepository(UserAccountEntity);
    const account = await accounts.findOne({
      where: { staffId: person.id },
      lock: { mode: 'pessimistic_write' },
    });
    if (account) {
      const releasedEmail = isRetiredAccountEmail(account.email)
        ? null
        : account.email;
      await accounts.save({
        ...account,
        email: retiredAccountEmail(account.id),
        lockedAt: new Date(),
        tokenVersion: Number(account.tokenVersion) + 1,
        updatedBy: user.userId,
      });
      if (releasedEmail) {
        const branchId = person.scopeBranchId ?? person.branchId;
        await manager.getRepository(AuditLogEntity).save({
          scopeBranchId: branchId,
          // Cùng quy tắc với audit ca làm: actor khác chi nhánh bị FK chặn, vẫn ghi ở createdBy.
          actorUserId: user.branchId === branchId ? user.userId : null,
          entityType: 'user',
          entityId: account.id,
          action: 'account.email.release',
          beforeData: { email: releasedEmail, staffId: person.id },
          afterData: { email: retiredAccountEmail(account.id) },
          note: 'Nhả email tài khoản khi nhân sự nghỉ việc',
          createdBy: user.userId,
        });
      }
    }
    return {
      id: person.id,
      code: person.code,
      name: person.name,
      status: 'inactive',
    };
  }

  private async authorizeTeacherManage(user: JwtPayload, branchId: string) {
    await this.authorize(user, branchId, 'read');
    if (!(await this.permitted(user, WORK_SHIFT_TEACHER_MANAGE_PERMISSION)))
      throw new ForbiddenException('Bạn không có quyền quản lý giáo viên.');
  }

  private async requireSpecialty(manager: EntityManager, id?: string | null) {
    if (id && !(await manager.getRepository(SpecialtyEntity).existsBy({ id })))
      throw new BadRequestException('Chuyên môn không tồn tại.');
  }

  private async lockTeacher(
    manager: EntityManager,
    branchId: string,
    id: string,
  ) {
    const person = await manager.getRepository(StaffEntity).findOne({
      where: { id, branchId },
      lock: { mode: 'pessimistic_write' },
    });
    if (
      !person ||
      person.deletedAt ||
      person.type.trim().toLowerCase() !== 'teacher'
    )
      throw new NotFoundException('Không tìm thấy giáo viên trong chi nhánh.');
    return person;
  }

  /** Danh mục chuyên môn cho form giáo viên. */
  async specialties(user: JwtPayload, branchId: string) {
    await this.authorizeTeacherManage(user, branchId);
    await this.branch(this.db.manager, branchId);
    return this.db.getRepository(SpecialtyEntity).find({
      select: { id: true, code: true, name: true, status: true },
      order: { name: 'ASC', code: 'ASC' },
    });
  }

  /** Tạo giáo viên kèm tài khoản app giáo viên (vai trò `teacher`), trả mật khẩu tạm một lần. */
  async createTeacher(
    user: JwtPayload,
    branchId: string,
    dto: CreateWorkTeacherDto,
  ) {
    await this.authorizeTeacherManage(user, branchId);
    return this.employeeTransaction(branchId, async (manager) => {
      await this.branch(manager, branchId, true);
      await this.requireSpecialty(manager, dto.specialtyId);
      const email = this.accounts.accountEmail(dto.email);
      await this.assertStaffIdentityAvailable(
        manager,
        branchId,
        dto.code,
        email,
      );
      await this.accounts.assertAccountEmailAvailable(manager, email);
      const password = randomBytes(18).toString('base64url');
      const { id, code, name } = await this.staffService.create(
        {
          branchId,
          code: dto.code,
          name: dto.name,
          type: UserType.TEACHER,
          status: 'active',
          phone: dto.phone || undefined,
          email,
          specialtyId: dto.specialtyId || undefined,
        },
        user,
      );
      const passwordHash = await hash(password, 12);
      // StaffResourcePolicy đã tự cấp tài khoản giáo viên (mật khẩu mặc định) khi tạo hồ sơ TEACHER:
      // dùng lại tài khoản đó với mật khẩu tạm một lần, không tạo tài khoản thứ hai trùng email.
      const accounts = manager.getRepository(UserAccountEntity);
      const provisioned = await accounts.findOneBy({ staffId: String(id) });
      if (provisioned)
        await accounts.update(provisioned.id, {
          passwordHash,
          updatedBy: user.userId,
        });
      else
        await this.accounts.createLinkedAccount(
          manager,
          { staffId: String(id) },
          { email, passwordHash },
          { userId: user.userId, branchId },
          branchId,
        );
      return { id, code, name, credentials: { email, password } };
    });
  }

  async updateTeacher(
    user: JwtPayload,
    branchId: string,
    id: string,
    dto: UpdateWorkTeacherDto,
  ) {
    await this.authorizeTeacherManage(user, branchId);
    return this.employeeTransaction(branchId, async (manager) => {
      await this.branch(manager, branchId, true);
      const person = await this.lockTeacher(manager, branchId, id);
      await this.requireSpecialty(manager, dto.specialtyId);
      const accounts = manager.getRepository(UserAccountEntity);
      const account = await accounts.findOne({
        where: { staffId: id },
        lock: { mode: 'pessimistic_write' },
      });
      const email = dto.email
        ? this.accounts.accountEmail(dto.email)
        : undefined;
      const changedEmail = email && email !== (account?.email ?? person.email);
      if (changedEmail || dto.code !== person.code)
        await this.assertStaffIdentityAvailable(
          manager,
          branchId,
          dto.code !== person.code ? dto.code : undefined,
          changedEmail ? email : undefined,
          person.id,
        );
      if (changedEmail)
        await this.accounts.assertAccountEmailAvailable(
          manager,
          email,
          account?.id,
        );
      const saved = await manager.getRepository(StaffEntity).save({
        ...person,
        code: dto.code,
        name: dto.name,
        phone: dto.phone === undefined ? person.phone : dto.phone || null,
        specialtyId:
          dto.specialtyId === undefined
            ? person.specialtyId
            : dto.specialtyId || null,
        email: email ?? person.email,
        updatedBy: user.userId,
      });
      if (account && changedEmail) {
        account.email = email;
        account.updatedBy = user.userId;
        await accounts.save(account);
      }
      return { id: saved.id, code: saved.code, name: saved.name };
    });
  }

  /**
   * Cho giáo viên nghỉ việc. Còn buổi dạy sắp tới thì từ chối: lịch học chỉ admin CRM thao tác,
   * nên admin phải đổi giáo viên hoặc hủy các buổi đó trước.
   */
  async deactivateTeacher(user: JwtPayload, branchId: string, id: string) {
    await this.authorizeTeacherManage(user, branchId);
    return this.employeeTransaction(branchId, async (manager) => {
      await this.branch(manager, branchId, true);
      const person = await this.lockTeacher(manager, branchId, id);
      const upcoming = await manager
        .getRepository(ScheduleEntity)
        .createQueryBuilder('schedule')
        .where('schedule.teacherId = :id', { id })
        .andWhere('schedule.endAt > :now', { now: new Date(Date.now()) })
        .andWhere('schedule.cancelledAt IS NULL')
        .andWhere('schedule.status <> :cancelled', {
          cancelled: ScheduleStatus.CANCELLED,
        })
        .getCount();
      if (upcoming)
        throw new ConflictException(
          `Giáo viên còn ${upcoming} buổi dạy sắp tới. Nhờ admin đổi giáo viên hoặc hủy các buổi này trước khi cho nghỉ việc.`,
        );
      return this.retireStaff(manager, user, person);
    });
  }

  private async canReadClassSchedules(user: JwtPayload) {
    return (
      isAdministrator(user.userType) ||
      (await this.permitted(user, WORK_SHIFT_CLASS_SCHEDULE_READ_PERMISSION))
    );
  }

  /** Lịch học của chi nhánh, chỉ đọc (thêm/sửa/hủy buổi học ở CRM admin). */
  async classSchedules(
    user: JwtPayload,
    branchId: string,
    { from, to, teacherId }: WorkClassScheduleQueryDto,
  ) {
    await this.authorize(user, branchId, 'read');
    if (!(await this.canReadClassSchedules(user)))
      throw new ForbiddenException('Bạn không có quyền xem lịch học.');
    const start = Date.parse(`${from}T00:00:00+07:00`);
    const end = Date.parse(`${to}T00:00:00+07:00`) + 86_400_000;
    if (!(end > start) || end - start > 42 * 86_400_000)
      throw new BadRequestException(
        'Khoảng ngày không hợp lệ (tối đa 42 ngày).',
      );
    await this.branch(this.db.manager, branchId);
    const query = this.db
      .getRepository(ScheduleEntity)
      .createQueryBuilder('schedule')
      .leftJoin('schedule.class', 'class')
      .leftJoin('schedule.teacher', 'teacher')
      .leftJoin('schedule.room', 'room')
      .select([
        'schedule.id',
        'schedule.startAt',
        'schedule.endAt',
        'schedule.status',
        'schedule.cancelledAt',
        'class.id',
        'class.code',
        'class.name',
        'teacher.id',
        'teacher.code',
        'teacher.name',
        'room.id',
        'room.name',
      ])
      .where('schedule.branchId = :branchId', { branchId })
      .andWhere('schedule.startAt >= :start AND schedule.startAt < :end', {
        start: new Date(start),
        end: new Date(end),
      })
      .orderBy('schedule.startAt', 'ASC');
    if (teacherId)
      query.andWhere('schedule.teacherId = :teacherId', { teacherId });
    const rows = await query.getMany();
    return {
      branchId,
      from,
      to,
      // HRM chỉ xem; thao tác lịch học qua CRM admin.
      readOnly: true,
      schedules: rows.map((row) => ({
        id: row.id,
        startAt: row.startAt,
        endAt: row.endAt,
        status: row.cancelledAt ? ScheduleStatus.CANCELLED : row.status,
        class: row.class
          ? { id: row.class.id, code: row.class.code, name: row.class.name }
          : null,
        teacher: row.teacher
          ? {
              id: row.teacher.id,
              code: row.teacher.code,
              name: row.teacher.name,
            }
          : null,
        room: row.room ? { id: row.room.id, name: row.room.name } : null,
      })),
    };
  }

  async departments(user: JwtPayload, branchId: string) {
    await this.authorize(user, branchId, 'read');
    await this.branch(this.db.manager, branchId);
    // Phòng ban dùng chung mọi chi nhánh; `branchId` chỉ dùng để kiểm tra quyền xem tại cơ sở.
    const departments = await this.db.getRepository(DepartmentEntity).find({
      select: { id: true, code: true, name: true, status: true },
      order: { name: 'ASC', code: 'ASC' },
    });
    // Chỉ super_hrm được thay đổi danh mục phòng ban dùng chung.
    return { departments, canManage: this.isSuperHrm() };
  }

  async saveDepartment(
    user: JwtPayload,
    branchId: string,
    dto: SaveWorkDepartmentDto,
    id?: string,
  ) {
    // Route chạy ngoài phạm vi chi nhánh cho super_hrm (`CrossBranchScope` không param); `branchId`
    // chỉ là cơ sở đang mở trên HRM, phòng ban không thuộc chi nhánh nào.
    await this.departmentService.assertCanManage(user);
    return this.db.transaction(async (manager) => {
      await this.branch(manager, branchId);
      if (!id) return this.departmentService.create(dto, user);
      if (!(await manager.getRepository(DepartmentEntity).existsBy({ id })))
        throw new NotFoundException('Phòng ban không tồn tại.');
      return this.departmentService.update(id, dto, user);
    });
  }

  private async authorizeEmployeeCreate(user: JwtPayload) {
    if (
      !this.transactions.hasGrant(WORK_SHIFT_EMPLOYEE_CREATE_PERMISSION) &&
      !(await this.permitted(user, WORK_SHIFT_EMPLOYEE_CREATE_PERMISSION))
    )
      throw new ForbiddenException('Bạn không có quyền thêm nhân viên.');
  }

  private async requireDepartment(manager: EntityManager, id: string) {
    if (!(await manager.getRepository(DepartmentEntity).existsBy({ id })))
      throw new BadRequestException('Phòng ban không tồn tại.');
  }

  private employeeDraftScope(branchId: string) {
    return { kind: HRM_EMPLOYEE_DRAFT_KIND, scopeBranchId: branchId };
  }

  async employeeDrafts(user: JwtPayload, branchId: string) {
    await this.authorize(user, branchId, 'read');
    await this.authorizeEmployeeCreate(user);
    const rows = await this.db.getRepository(WorkspaceRecordEntity).find({
      where: this.employeeDraftScope(branchId),
      order: { createdAt: 'DESC' },
    });
    return rows.map((row) => ({ ...row.content, id: row.id }));
  }

  private async assertNoDuplicateEmployeeDraft(
    manager: EntityManager,
    branchId: string,
    dto: { code: string; email?: string },
    ownDraftId?: string,
  ) {
    const drafts = await manager
      .getRepository(WorkspaceRecordEntity)
      .findBy(this.employeeDraftScope(branchId));
    if (
      drafts.some(
        (row) =>
          row.id !== ownDraftId &&
          (row.content.code === dto.code ||
            (dto.email && row.content.email === dto.email.toLowerCase())),
      )
    )
      throw new ConflictException(
        'Mã nhân viên hoặc email đã có trong hồ sơ chờ.',
      );
  }

  async saveEmployeeDraft(
    user: JwtPayload,
    branchId: string,
    dto: CreateWorkEmployeeDto,
    id?: string,
  ) {
    if (id) await this.authorize(user, branchId, 'read');
    await this.authorizeEmployeeCreate(user);
    return this.db.transaction(async (manager) => {
      await this.branch(manager, branchId, true);
      await this.requireDepartment(manager, dto.departmentId);
      const email = this.accounts.accountEmail(dto.email);
      await this.accounts.assertAccountEmailAvailable(manager, email);
      const repo = manager.getRepository(WorkspaceRecordEntity);
      const scope = this.employeeDraftScope(branchId);
      const previous = id ? await repo.findOneBy({ ...scope, id }) : null;
      if (id && !previous)
        throw new NotFoundException('Hồ sơ chờ không tồn tại.');
      await this.assertNoDuplicateEmployeeDraft(manager, branchId, dto, id);
      await this.assertStaffIdentityAvailable(
        manager,
        branchId,
        dto.code,
        email,
      );
      if (
        await manager
          .getRepository(StaffEntity)
          // Email chỉ giữ chỗ khi nhân sự còn hoạt động; mã nhân viên không bao giờ dùng lại.
          .existsBy([
            { code: dto.code },
            { email, deletedAt: IsNull(), status: Not('inactive') },
          ])
      )
        throw new ConflictException('Mã nhân viên hoặc email đã tồn tại.');

      const row = await repo.save(
        repo.create({
          ...previous,
          ...scope,
          name: dto.name,
          content: {
            code: dto.code,
            name: dto.name,
            departmentId: dto.departmentId,
            phone: dto.phone,
            email,
          },
          createdBy: previous?.createdBy ?? user.userId,
          updatedBy: user.userId,
        }),
      );
      return { ...row.content, id: row.id };
    });
  }

  async attachEmployeeDraft(user: JwtPayload, branchId: string, id: string) {
    await this.authorize(user, branchId, 'read');
    await this.authorizeEmployeeCreate(user);
    return this.employeeTransaction(branchId, async (manager) => {
      await this.branch(manager, branchId, true);
      const repo = manager.getRepository(WorkspaceRecordEntity);
      const row = await repo.findOneBy({
        ...this.employeeDraftScope(branchId),
        id,
      });
      if (!row) throw new NotFoundException('Hồ sơ chờ không tồn tại.');
      const dto = plainToInstance(CreateWorkEmployeeDto, row.content);
      if (validateSync(dto).length)
        throw new ConflictException(
          'Cần cập nhật thông tin hồ sơ trước khi gán chi nhánh.',
        );
      await this.requireDepartment(manager, dto.departmentId);
      const employee = await this.persistEmployee(manager, user, branchId, dto);
      await repo.delete(row.id);
      return employee;
    });
  }

  /**
   * Mã nhân viên/email unique toàn hệ thống nhưng RLS chỉ cho thấy chi nhánh hiện tại:
   * tra người đang giữ trên mọi chi nhánh để báo rõ trùng với ai (và ghi log để tra cứu).
   */
  private async assertStaffIdentityAvailable(
    manager: EntityManager,
    branchId: string,
    code: string | undefined,
    email: string | undefined,
    exceptStaffId?: string,
  ) {
    const owners = await findStaffIdentityOwners(
      manager,
      code,
      email,
      exceptStaffId,
    );
    if (!owners.length) return;
    this.logger.warn(
      `Staff identity conflict branch=${branchId} code=${code ?? '-'} email=${email ?? '-'}: ${owners
        .map((owner) => `[${owner.field}] ${describeOwner(owner)}`)
        .join('; ')}`,
    );
    throw identityConflict(owners, code, email);
  }

  private async employeeTransaction<T>(
    branchId: string,
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    try {
      // StaffService và cấp tài khoản dùng cùng transaction kể cả với SUPER_ADMIN.
      return await this.transactions.run(branchId, () =>
        this.db.transaction(work),
      );
    } catch (error) {
      const duplicate = duplicateKeyInfo(error);
      if (duplicate) {
        // Giữ chi tiết ràng buộc trong log để tra cứu; client chỉ nhận thông báo theo cột.
        this.logger.warn(
          `Duplicate key on ${duplicate.table ?? '?'}.${duplicate.column ?? '?'} (${duplicate.constraint ?? '?'}) branch=${branchId}`,
        );
        throw duplicateKeyConflict(duplicate);
      }
      throw error;
    }
  }

  private async persistEmployee(
    manager: EntityManager,
    user: JwtPayload,
    branchId: string,
    dto: CreateWorkEmployeeDto,
  ) {
    const email = this.accounts.accountEmail(dto.email);
    await this.assertStaffIdentityAvailable(manager, branchId, dto.code, email);
    await this.accounts.assertAccountEmailAvailable(manager, email);
    const password = randomBytes(18).toString('base64url');
    const passwordHash = await hash(password, 12);
    const { id, code, name } = await this.staffService.create(
      {
        branchId,
        departmentId: dto.departmentId,
        code: dto.code,
        name: dto.name,
        type: UserType.KINH_DOANH,
        status: 'active',
        phone: dto.phone || undefined,
        email,
      },
      user,
    );
    await this.accounts.createLinkedAccount(
      manager,
      { staffId: String(id) },
      { email, passwordHash },
      { userId: user.userId, branchId },
      branchId,
      WORK_SHIFT_EMPLOYEE_ROLE,
    );
    return { id, code, name, credentials: { email, password } };
  }
  async configure(user: JwtPayload, branchId: string, dto: SaveWorkShiftsDto) {
    await this.authorize(user, branchId, 'assign');
    const ids = new Set<string>(),
      names = new Set<string>();
    const fixed = defaults(branchId);
    const shifts = dto.shifts.map((value) => {
      const name = value.name.trim();
      const key = name.toLocaleLowerCase('vi');
      const reserved = fixed.find((shift) => shift.id === value.id);
      if (!value.id.trim() || !name || ids.has(value.id) || names.has(key))
        throw new BadRequestException(
          'Mã hoặc tên ca làm bị trống hoặc trùng.',
        );
      if (
        !reserved &&
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          value.id,
        )
      )
        throw new BadRequestException('Mã ca bổ sung phải là UUID.');
      if (reserved && name !== reserved.name)
        throw new BadRequestException('Giữ nguyên tên Ca sáng và Ca tối.');
      if (value.start >= value.end)
        throw new BadRequestException(
          `${name}: giờ kết thúc phải sau giờ bắt đầu trong cùng ngày.`,
        );
      ids.add(value.id);
      names.add(key);
      return { id: value.id, name, start: value.start, end: value.end };
    });
    if (fixed.some((shift) => !ids.has(shift.id)))
      throw new BadRequestException('Cần cấu hình đủ Ca sáng và Ca tối.');
    return this.db.transaction(async (manager) => {
      // Serialize first creation and subsequent saves on the existing branch row.
      await this.branch(manager, branchId, true);
      const old = await this.read(manager, branchId);
      const before = this.response(branchId, old);
      if (dto.revision !== before.revision)
        throw new ConflictException(
          'Ca làm đã được cập nhật ở nơi khác. Tải lại dữ liệu trước khi lưu.',
        );
      if (before.shifts.some((shift) => !ids.has(shift.id)))
        throw new BadRequestException('Không thể bỏ ca đã lưu khỏi cấu hình.');
      // Giữ phân lịch khi client cũ chỉ lưu định nghĩa ca làm.
      const roster = dto.roster
        ? await this.roster.prepare(
            manager,
            user,
            dto.roster,
            before.roster,
            shifts,
            undefined,
            { branchId },
          )
        : before.roster;
      return this.persist(
        manager,
        user,
        branchId,
        old,
        before,
        shifts,
        roster,
        'configure',
      );
    });
  }
  private async persist(
    manager: EntityManager,
    user: JwtPayload,
    branchId: string,
    old: WorkspaceRecordEntity | null,
    before: Snapshot,
    shifts: WorkShiftDto[],
    roster: WorkRosterSnapshot,
    action: string,
  ) {
    const repository = manager.getRepository(WorkspaceRecordEntity);
    const row = await repository.save(
      repository.create({
        ...old,
        kind,
        scopeBranchId: branchId,
        name: 'Cấu hình ca làm',
        status: 'active',
        content: { revision: before.revision + 1, shifts, roster },
        createdBy: old?.createdBy || user.userId,
        updatedBy: user.userId,
      }),
    );
    const after = this.response(branchId, row);
    await manager.getRepository(AuditLogEntity).save({
      scopeBranchId: branchId,
      // Tài khoản super_hrm thuộc chi nhánh khác: FK actor bị chặn tham chiếu liên chi nhánh,
      // người thao tác vẫn được ghi ở `createdBy`.
      actorUserId: user.branchId === branchId ? user.userId : null,
      entityType: kind,
      entityId: row.id,
      action,
      beforeData: { ...before },
      afterData: { ...after },
      createdBy: user.userId,
    });
    return after;
  }
  /**
   * Thao tác đơn lẻ trên roster: khóa cơ sở, kiểm tra revision, áp dụng thay đổi
   * lên bản sao roster rồi chạy lại toàn bộ kiểm tra của `WorkRosterService`.
   */
  private async mutate(
    user: JwtPayload,
    branchId: string,
    revision: number,
    action: string,
    label: string,
    change: (roster: WorkRosterDto, before: Snapshot) => void,
  ) {
    await this.authorize(user, branchId, 'assign');
    return this.db.transaction((manager) =>
      this.applyRosterChange(
        manager,
        user,
        branchId,
        revision,
        action,
        label,
        change,
      ),
    );
  }
  /**
   * Lõi dùng chung của thao tác admin và tự chấm công: khóa cơ sở, kiểm tra revision
   * (nếu có), sửa bản sao roster, chạy lại `WorkRosterService.prepare` rồi lưu kèm audit.
   */
  private async applyRosterChange(
    manager: EntityManager,
    user: JwtPayload,
    branchId: string,
    revision: number | null,
    action: string,
    label: string,
    change: (roster: WorkRosterDto, before: Snapshot) => void,
    options: { selfAssignmentId?: string } = {},
  ) {
    await this.branch(manager, branchId, true);
    const old = await this.read(manager, branchId);
    const before = this.response(branchId, old);
    if (revision !== null && revision !== before.revision)
      throw new ConflictException(
        'Ca làm đã được cập nhật ở nơi khác. Tải lại dữ liệu trước khi lưu.',
      );
    const draft: WorkRosterDto = structuredClone({
      assignments: before.roster.assignments,
      attendance: before.roster.attendance,
      preferences: before.roster.preferences,
    });
    change(draft, before);
    const roster = await this.roster.prepare(
      manager,
      user,
      draft,
      before.roster,
      before.shifts,
      label,
      { ...options, branchId },
    );
    return this.persist(
      manager,
      user,
      branchId,
      old,
      before,
      before.shifts,
      roster,
      action,
    );
  }
  private find(roster: WorkRosterDto, assignmentId: string) {
    const item = roster.assignments.find((a) => a.id === assignmentId);
    if (!item) throw new NotFoundException('Không tìm thấy lịch phân công.');
    return item;
  }
  private hasAttendance(roster: WorkRosterDto, assignmentId: string) {
    return roster.attendance.some((r) => r.assignmentId === assignmentId);
  }
  /** Phân nhân viên vào ca làm (nhiều nhân viên / nhiều ngày trong một lần). */
  assignEmployees(
    user: JwtPayload,
    branchId: string,
    dto: AssignEmployeeShiftsDto,
  ) {
    return this.mutate(
      user,
      branchId,
      dto.revision,
      'assign-employees',
      `Phân ${dto.assignments.length} lịch nhân viên`,
      (roster, before) => {
        for (const item of dto.assignments) {
          const shift = before.shifts.find((s) => s.id === item.shiftId);
          if (!shift)
            throw new BadRequestException('Ca làm không thuộc cơ sở.');
          roster.assignments.push({
            id: randomUUID(),
            kind: 'employee',
            branchId,
            personId: item.personId,
            employeeType: item.employeeType,
            date: item.date,
            shiftId: shift.id,
            shiftName: shift.name,
            start: shift.start,
            end: shift.end,
          });
        }
      },
    );
  }
  /** Đổi ca của một lịch nhân viên. */
  swapShift(
    user: JwtPayload,
    branchId: string,
    assignmentId: string,
    dto: SwapWorkShiftDto,
  ) {
    return this.mutate(
      user,
      branchId,
      dto.revision,
      'swap-shift',
      'Đổi ca làm',
      (roster, before) => {
        const item = this.find(roster, assignmentId);
        if (item.kind !== 'employee')
          throw new BadRequestException('Chỉ đổi ca cho nhân viên.');
        const shift = before.shifts.find((s) => s.id === dto.shiftId);
        if (!shift) throw new BadRequestException('Ca làm không thuộc cơ sở.');
        if (shift.id === item.shiftId)
          throw new BadRequestException('Ca mới trùng ca hiện tại.');
        if (this.hasAttendance(roster, item.id))
          throw new ConflictException(
            'Lịch đã có chấm công, không thể đổi ca.',
          );
        item.shiftId = shift.id;
        item.shiftName = shift.name;
        item.start = shift.start;
        item.end = shift.end;
      },
    );
  }
  /** Thay người (nhân viên hoặc giáo viên) trong một lịch, bắt buộc có lý do. */
  replacePerson(
    user: JwtPayload,
    branchId: string,
    assignmentId: string,
    dto: ReplaceWorkPersonDto,
  ) {
    return this.mutate(
      user,
      branchId,
      dto.revision,
      'replace-person',
      'Thay người',
      (roster) => {
        const item = this.find(roster, assignmentId);
        const reason = dto.reason.trim();
        if (!reason)
          throw new BadRequestException('Cần nhập lý do thay người.');
        if (dto.personId === item.personId)
          throw new BadRequestException('Người thay trùng người hiện tại.');
        if (this.hasAttendance(roster, item.id))
          throw new ConflictException(
            'Lịch đã có chấm công, không thể thay người.',
          );
        item.originalPersonId = item.originalPersonId || item.personId;
        item.personId = dto.personId;
        item.replacementReason = reason;
      },
    );
  }
  /** Xóa một lịch phân công (kèm chấm công gắn với lịch đó). */
  removeAssignment(
    user: JwtPayload,
    branchId: string,
    assignmentId: string,
    revision: number,
  ) {
    return this.mutate(
      user,
      branchId,
      revision,
      'remove-assignment',
      'Xóa lịch phân công',
      (roster) => {
        this.find(roster, assignmentId);
        roster.assignments = roster.assignments.filter(
          (a) => a.id !== assignmentId,
        );
        roster.attendance = roster.attendance.filter(
          (r) => r.assignmentId !== assignmentId,
        );
      },
    );
  }
  /** Đăng ký ngày nghỉ (OFF). Đã có lịch ngày đó thì phải thay người/xóa lịch trước. */
  createDayOff(user: JwtPayload, branchId: string, dto: CreateDayOffDto) {
    return this.mutate(
      user,
      branchId,
      dto.revision,
      'create-day-off',
      'Đăng ký ngày nghỉ',
      (roster) => {
        if (
          roster.assignments.some(
            (a) => a.personId === dto.personId && a.date === dto.date,
          )
        )
          throw new ConflictException(
            'Nhân sự đã có lịch ngày này, hãy thay người hoặc xóa lịch trước.',
          );
        if (
          roster.preferences.some(
            (p) => p.personId === dto.personId && p.date === dto.date,
          )
        )
          throw new ConflictException('Ngày nghỉ đã được đăng ký.');
        roster.preferences.push({
          personId: dto.personId,
          branchId,
          date: dto.date,
          shiftId: 'OFF',
        });
      },
    );
  }
  /** Hủy ngày nghỉ (OFF). */
  deleteDayOff(
    user: JwtPayload,
    branchId: string,
    query: DeleteDayOffQueryDto,
  ) {
    return this.mutate(
      user,
      branchId,
      query.revision,
      'delete-day-off',
      'Hủy ngày nghỉ',
      (roster) => {
        const next = roster.preferences.filter(
          (p) => !(p.personId === query.personId && p.date === query.date),
        );
        if (next.length === roster.preferences.length)
          throw new NotFoundException('Không tìm thấy ngày nghỉ.');
        roster.preferences = next;
      },
    );
  }

  /**
   * Nhân viên đang đăng nhập: danh tính và cơ sở lấy từ JWT + tài khoản, không nhận từ client.
   * Quản trị viên/giáo viên không có lịch nhân viên nên không dùng luồng tự chấm công.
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
  /** Ca của chính nhân viên trong khoảng ngày [from, to], sắp theo ngày và giờ bắt đầu. */
  private selfAssignments(
    snapshot: Snapshot,
    staff: StaffEntity,
    now: number,
    from: string,
    to: string,
    checks: WorkAttendanceCheckEntity[],
  ) {
    return snapshot.roster.assignments
      .filter(
        (a) =>
          a.kind === 'employee' &&
          a.personId === staff.id &&
          a.date >= from &&
          a.date <= to,
      )
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) || a.start.localeCompare(b.start),
      )
      .map((a) => {
        const record =
          snapshot.roster.attendance.find((r) => r.assignmentId === a.id) ||
          null;
        const window = selfCheckInWindow(a);
        return {
          id: a.id,
          date: a.date,
          start: a.start,
          end: a.end,
          shiftId: a.shiftId || null,
          shiftName: a.shiftName || null,
          employeeType: a.employeeType || null,
          attendance: record
            ? {
                checkIn: record.checkIn || null,
                checkOut: record.checkOut || null,
                source: record.source,
                checkInPhotoId: record.checkInPhotoId || null,
              }
            : null,
          // Các lần tự check của ca (cũ trước), để nhân viên xem lại lý do đã gửi.
          checks: checks
            .filter((c) => c.assignmentId === a.id)
            .map((c) => ({
              type: c.type,
              checkAt: new Date(c.checkAt).toISOString(),
              reason: c.reason || null,
              photoId: c.photoId || null,
            })),
          checkInOpensAt: new Date(window.open).toISOString(),
          checkInClosesAt: new Date(window.close).toISOString(),
          canCheckIn: !record && now >= window.open && now <= window.close,
          canCheckOut:
            record?.source === 'self' && !!record.checkIn && !record.checkOut,
        };
      });
  }
  /** Chỉ trả lịch hôm nay của chính nhân viên; không lộ roster của người khác. */
  private async selfView(
    manager: EntityManager,
    snapshot: Snapshot,
    staff: StaffEntity,
    now: number,
  ) {
    const date = vnDate(now);
    return {
      serverTime: new Date(now).toISOString(),
      date,
      staff: { id: staff.id, name: staff.name },
      assignments: this.selfAssignments(
        snapshot,
        staff,
        now,
        date,
        date,
        await this.selfChecks(manager, snapshot, staff, date, date),
      ),
    };
  }
  /** Các lần tự check thuộc ca của chính nhân viên trong khoảng ngày, sắp theo giờ check. */
  private async selfChecks(
    manager: EntityManager,
    snapshot: Snapshot,
    staff: StaffEntity,
    from: string,
    to: string,
  ) {
    const ids = snapshot.roster.assignments
      .filter(
        (a) =>
          a.kind === 'employee' &&
          a.personId === staff.id &&
          a.date >= from &&
          a.date <= to,
      )
      .map((a) => a.id);
    if (!ids.length) return [];
    return manager.getRepository(WorkAttendanceCheckEntity).find({
      where: { assignmentId: In(ids), scopeBranchId: staff.branchId },
      order: { checkAt: 'ASC' },
    });
  }
  /** Khoảng ngày YYYY-MM-DD hợp lệ, tối đa 62 ngày (dùng chung cho lịch nhân viên và lịch sử check). */
  private assertDayRange(from: string, to: string) {
    const days =
      (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000;
    if (!Number.isFinite(days) || days < 0)
      throw new BadRequestException('Khoảng ngày không hợp lệ.');
    if (days > 61)
      throw new BadRequestException('Chỉ xem tối đa 62 ngày mỗi lần.');
  }
  /** Lịch làm hôm nay (giờ Việt Nam) của nhân viên đang đăng nhập kèm trạng thái chấm công. */
  async todayForSelf(user: JwtPayload) {
    const manager = this.db.manager;
    const staff = await this.resolveSelfStaff(manager, user);
    const snapshot = this.response(
      staff.branchId,
      await this.read(manager, staff.branchId),
    );
    return this.selfView(manager, snapshot, staff, Date.now());
  }
  /**
   * Lịch làm của nhân viên đang đăng nhập trong khoảng ngày (tối đa 62 ngày).
   * Chỉ trả ca của chính nhân viên; chấm công vẫn chỉ áp dụng cho ca hôm nay.
   */
  async scheduleForSelf(user: JwtPayload, from: string, to: string) {
    this.assertDayRange(from, to);
    const manager = this.db.manager;
    const staff = await this.resolveSelfStaff(manager, user);
    const snapshot = this.response(
      staff.branchId,
      await this.read(manager, staff.branchId),
    );
    const now = Date.now();
    return {
      serverTime: new Date(now).toISOString(),
      today: vnDate(now),
      from,
      to,
      staff: { id: staff.id, name: staff.name },
      assignments: this.selfAssignments(
        snapshot,
        staff,
        now,
        from,
        to,
        await this.selfChecks(manager, snapshot, staff, from, to),
      ),
    };
  }
  /**
   * Nhân viên tự check-in ca hôm nay kèm ảnh chụp tại chỗ; giờ ghi nhận là giờ server.
   * `reason` bắt buộc khi check-in sau giờ bắt đầu ca (tính theo giờ server).
   */
  selfCheckIn(
    user: JwtPayload,
    assignmentId: string,
    photo?: CheckInPhotoUpload,
    reason?: unknown,
  ) {
    return this.selfAttendanceWithPhoto(
      user,
      assignmentId,
      'check-in',
      photo,
      reason,
    );
  }
  /**
   * Nhân viên tự check-out ca đã check-in kèm ảnh chụp tại chỗ; giờ ghi nhận là giờ server.
   * `reason` bắt buộc khi check-out trước giờ kết thúc ca.
   */
  selfCheckOut(
    user: JwtPayload,
    assignmentId: string,
    photo?: CheckInPhotoUpload,
    reason?: unknown,
  ) {
    return this.selfAttendanceWithPhoto(
      user,
      assignmentId,
      'check-out',
      photo,
      reason,
    );
  }
  /**
   * Check-in và check-out đều bắt buộc ảnh chụp tại chỗ.
   * Ảnh được ghi đĩa trước transaction (không giữ khóa cơ sở khi ghi tệp) và bị xóa nếu chấm công lỗi.
   */
  private async selfAttendanceWithPhoto(
    user: JwtPayload,
    assignmentId: string,
    mode: 'check-in' | 'check-out',
    photo: CheckInPhotoUpload | undefined,
    reason: unknown,
  ) {
    const text = this.attendanceReason(reason);
    if (!photo?.buffer?.length)
      throw new BadRequestException(`Vui lòng chụp ảnh khi ${mode}.`);
    if (photo.buffer.length > CHECK_IN_PHOTO_MAX_BYTES)
      throw new BadRequestException(`Ảnh ${mode} tối đa 5 MB.`);
    const mimeType = detectImageMime(photo.buffer);
    if (!mimeType)
      throw new BadRequestException(`Ảnh ${mode} phải là JPEG, PNG hoặc WebP.`);
    const directory = photoDirectory();
    const key = await this.storage.write(directory, photo.buffer);
    try {
      return await this.selfAttendance(user, assignmentId, mode, text, {
        id: randomUUID(),
        key,
        mimeType,
        size: photo.buffer.length,
      });
    } catch (error) {
      await this.storage.remove(directory, key).catch(() => undefined);
      throw error;
    }
  }
  /** Lý do lệch giờ: chuỗi đã trim (rỗng nếu không gửi), tối đa 500 ký tự. */
  private attendanceReason(reason: unknown) {
    const text = typeof reason === 'string' ? reason.trim() : '';
    if (text.length > ATTENDANCE_REASON_MAX)
      throw new BadRequestException('Lý do tối đa 500 ký tự.');
    return text;
  }
  /** Ảnh check-in/check-out của chính nhân viên (chỉ ảnh gắn với ca của mình trong cơ sở). */
  async selfAttendancePhoto(user: JwtPayload, fileId: string) {
    const manager = this.db.manager;
    const staff = await this.resolveSelfStaff(manager, user);
    const roster = this.response(
      staff.branchId,
      await this.read(manager, staff.branchId),
    ).roster;
    const record = roster.attendance.find((r) => r.checkInPhotoId === fileId);
    // Ảnh check-out chỉ nằm trong lịch sử check (`work_attendance_check.photo_id`).
    const assignmentId =
      record?.assignmentId ??
      (
        await manager.getRepository(WorkAttendanceCheckEntity).findOneBy({
          photoId: fileId,
          scopeBranchId: staff.branchId,
        })
      )?.assignmentId;
    if (
      !assignmentId ||
      !roster.assignments.some(
        (a) => a.id === assignmentId && a.personId === staff.id,
      )
    )
      throw new NotFoundException('Không tìm thấy ảnh chấm công.');
    return this.loadAttendancePhoto(manager, fileId);
  }
  /** Ảnh check-in/check-out thuộc cơ sở; cùng điều kiện xem như phân lịch. */
  async branchAttendancePhoto(
    user: JwtPayload,
    branchId: string,
    fileId: string,
  ) {
    await this.authorize(user, branchId, 'read');
    const manager = this.db.manager;
    const roster = this.response(
      branchId,
      await this.read(manager, branchId),
    ).roster;
    if (
      !roster.attendance.some((r) => r.checkInPhotoId === fileId) &&
      !(await manager.getRepository(WorkAttendanceCheckEntity).existsBy({
        photoId: fileId,
        scopeBranchId: branchId,
      }))
    )
      throw new NotFoundException('Không tìm thấy ảnh chấm công.');
    return this.loadAttendancePhoto(manager, fileId);
  }
  private async loadAttendancePhoto(manager: EntityManager, fileId: string) {
    const file = await manager
      .getRepository(FileObjectEntity)
      .findOneBy({ id: fileId });
    if (!file?.storageKey.startsWith(PHOTO_KEY_PREFIX))
      throw new NotFoundException('Không tìm thấy ảnh chấm công.');
    return {
      mimeType: file.mimeType,
      buffer: await this.storage.read(
        photoDirectory(),
        file.storageKey.slice(PHOTO_KEY_PREFIX.length),
      ),
    };
  }
  private selfAttendance(
    user: JwtPayload,
    assignmentId: string,
    mode: 'check-in' | 'check-out',
    reason: string,
    photo?: CheckInPhoto,
  ) {
    return this.db.transaction(async (manager) => {
      const staff = await this.resolveSelfStaff(manager, user);
      let at = Date.now();
      // Lý do chỉ lưu khi lệch giờ ca; đúng giờ thì bỏ qua giá trị client gửi.
      let storedReason: string | null = null;
      const after = await this.applyRosterChange(
        manager,
        user,
        staff.branchId,
        null,
        `self-${mode}`,
        mode === 'check-in'
          ? 'Nhân viên tự check-in'
          : 'Nhân viên tự check-out',
        (roster) => {
          // Lấy giờ sau khi đã khóa cơ sở để giờ ghi nhận khớp thứ tự ghi.
          at = Date.now();
          const item = roster.assignments.find(
            (a) =>
              a.id === assignmentId &&
              a.kind === 'employee' &&
              a.personId === staff.id,
          );
          if (!item)
            throw new NotFoundException('Không tìm thấy ca làm của bạn.');
          if (item.date !== vnDate(at))
            throw new BadRequestException('Chỉ được chấm công ca làm hôm nay.');
          const index = roster.attendance.findIndex(
            (r) => r.assignmentId === item.id,
          );
          const record = index >= 0 ? roster.attendance[index] : undefined;
          if (record && record.source !== 'self')
            throw new ConflictException('Ca đã được quản trị viên chấm công.');
          const timestamp = new Date(at).toISOString();
          if (mode === 'check-in') {
            if (record) throw new ConflictException('Bạn đã check-in ca này.');
            const window = selfCheckInWindow(item);
            if (at < window.open || at > window.close)
              throw new BadRequestException(
                'Chưa đến hoặc đã quá giờ check-in của ca.',
              );
            if (lateCheckInMinutes(item, at) >= 1) {
              if (!reason)
                throw new BadRequestException(
                  'Vui lòng nhập lý do check-in muộn.',
                );
              storedReason = reason;
            }
            roster.attendance.push({
              assignmentId: item.id,
              checkIn: timestamp,
              checkOut: null,
              source: 'self',
              note: '',
              checkInPhotoId: photo?.id ?? null,
            });
            return;
          }
          if (!record?.checkIn)
            throw new BadRequestException(
              'Bạn cần check-in trước khi check-out.',
            );
          if (record.checkOut)
            throw new ConflictException('Bạn đã check-out ca này.');
          if (earlyCheckOutMinutes(item, at) >= 1) {
            if (!reason)
              throw new BadRequestException(
                'Vui lòng nhập lý do check-out sớm.',
              );
            storedReason = reason;
          }
          roster.attendance[index] = { ...record, checkOut: timestamp };
        },
        { selfAssignmentId: assignmentId },
      );
      // Chỉ lưu metadata ảnh sau khi check-in/check-out hợp lệ; cùng transaction với roster.
      if (photo) {
        const files = manager.getRepository(FileObjectEntity);
        await files.save(
          files.create({
            id: photo.id,
            fileName: `${mode.replace('-', '')}-${assignmentId}.${photo.mimeType.split('/')[1]}`,
            mimeType: photo.mimeType,
            sizeBytes: photo.size,
            storageKey: `${PHOTO_KEY_PREFIX}${photo.key}`,
            uploadedBy: user.userId,
            scopeBranchId: staff.branchId,
            createdBy: user.userId,
          }),
        );
      }
      // Lịch sử từng lần check; `check_at` = `created_at` = giờ server lúc ghi nhận.
      const checks = manager.getRepository(WorkAttendanceCheckEntity);
      await checks.save(
        checks.create({
          scopeBranchId: staff.branchId,
          checkAt: new Date(at),
          createdAt: new Date(at),
          type: mode,
          assignmentId,
          usersId: user.userId,
          photoId: photo?.id ?? null,
          reason: storedReason,
          description: null,
          createdBy: user.userId,
        }),
      );
      return this.selfView(manager, after, staff, at);
    });
  }
  /** Một dòng lịch sử check kèm thông tin ca (ca đã bị xóa khỏi roster: các trường ca = null). */
  private attendanceCheckView(
    check: WorkAttendanceCheckEntity,
    assignments: Map<string, WorkRosterSnapshot['assignments'][number]>,
  ) {
    const a = assignments.get(check.assignmentId);
    const checkAt = new Date(check.checkAt).getTime();
    const corrected = checkAt !== new Date(check.createdAt).getTime();
    return {
      id: check.id,
      type: check.type,
      checkAt: new Date(checkAt).toISOString(),
      createdAt: new Date(check.createdAt).toISOString(),
      // Nhân sự đã sửa giờ check: `check_at` khác giờ hệ thống nhận (`created_at`).
      corrected,
      correctedBy: corrected ? check.updatedBy || null : null,
      reason: check.reason || null,
      description: check.description || null,
      photoId: check.photoId || null,
      assignmentId: check.assignmentId,
      personId: a?.personId ?? null,
      date: a?.date ?? null,
      start: a?.start ?? null,
      end: a?.end ?? null,
      shiftName: a?.shiftName ?? null,
      // Muộn (check-in) hoặc sớm (check-out) so với giờ ca, tính lại theo `check_at` hiện tại.
      deviationMinutes: a
        ? check.type === 'check-in'
          ? lateCheckInMinutes(a, checkAt)
          : earlyCheckOutMinutes(a, checkAt)
        : 0,
    };
  }
  /**
   * Lịch sử check-in/check-out của cơ sở theo ngày check (giờ Việt Nam), mới nhất lên trước.
   * Cùng điều kiện xem như phân lịch; `canCorrect` cho biết người xem được sửa giờ check.
   */
  async branchAttendanceChecks(
    user: JwtPayload,
    branchId: string,
    from: string,
    to: string,
  ) {
    this.assertDayRange(from, to);
    await this.authorize(user, branchId, 'read');
    const manager = this.db.manager;
    const roster = this.response(
      branchId,
      await this.read(manager, branchId),
    ).roster;
    const rows = await manager.getRepository(WorkAttendanceCheckEntity).find({
      where: {
        scopeBranchId: branchId,
        checkAt: Between(
          new Date(vnTimestamp(from, '00:00')),
          new Date(vnTimestamp(to, '00:00') + 86_400_000 - 1),
        ),
      },
      order: { checkAt: 'DESC' },
    });
    const assignments = new Map(roster.assignments.map((a) => [a.id, a]));
    return {
      from,
      to,
      canCorrect: await this.permitted(
        user,
        WORK_SHIFT_ATTENDANCE_CORRECT_PERMISSION,
      ),
      checks: rows.map((row) => this.attendanceCheckView(row, assignments)),
    };
  }
  /**
   * Nhân sự sửa giờ một lần check (nhân viên chấm đúng giờ nhưng gửi trễ). Chỉ sửa `check_at`,
   * `created_at` giữ nguyên; giờ check-in/check-out của roster đồng bộ theo và ghi nhật ký kèm lý do sửa.
   */
  async correctAttendanceCheck(
    user: JwtPayload,
    branchId: string,
    id: string,
    dto: CorrectAttendanceCheckDto,
  ) {
    await this.authorize(user, branchId, 'read');
    if (!(await this.permitted(user, WORK_SHIFT_ATTENDANCE_CORRECT_PERMISSION)))
      throw new ForbiddenException(
        'Chỉ nhân sự được cấp quyền mới được sửa giờ chấm công.',
      );
    const note = dto.note.trim();
    if (!note) throw new BadRequestException('Vui lòng nhập lý do sửa giờ.');
    const checkAt = new Date(Date.parse(dto.checkAt));
    return this.db.transaction(async (manager) => {
      const checks = manager.getRepository(WorkAttendanceCheckEntity);
      const check = await checks.findOneBy({ id, scopeBranchId: branchId });
      if (!check) throw new NotFoundException('Không tìm thấy lần chấm công.');
      const key = check.type === 'check-in' ? 'checkIn' : 'checkOut';
      const after = await this.applyRosterChange(
        manager,
        user,
        branchId,
        null,
        'correct-attendance-check',
        `Nhân sự sửa giờ ${check.type}: ${note}`,
        (roster) => {
          const index = roster.attendance.findIndex(
            (r) => r.assignmentId === check.assignmentId,
          );
          const record = index >= 0 ? roster.attendance[index] : undefined;
          if (!record || record.source !== 'self')
            throw new ConflictException(
              'Ca đã được quản trị viên chấm công hoặc không còn bản ghi tự chấm công.',
            );
          // Chỉ sửa lần check đang là giờ chấm công của ca (không sửa lần check cũ đã bị thay).
          if (
            !record[key] ||
            Date.parse(record[key]) !== new Date(check.checkAt).getTime()
          )
            throw new ConflictException(
              'Lần check này không còn là giờ chấm công hiện tại của ca.',
            );
          roster.attendance[index] = {
            ...record,
            [key]: checkAt.toISOString(),
          };
        },
        { selfAssignmentId: check.assignmentId },
      );
      check.checkAt = checkAt;
      check.updatedBy = user.userId;
      const saved = await checks.save(check);
      return this.attendanceCheckView(
        saved,
        new Map(after.roster.assignments.map((a) => [a.id, a])),
      );
    });
  }
}
