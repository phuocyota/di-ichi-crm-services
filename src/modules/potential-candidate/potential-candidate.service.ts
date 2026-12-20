import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import { DEMO_BRANCH_CODE_PATTERN } from 'src/common/branch-scope/demo-branch';
import { SYSTEM_BRANCH_CODE } from 'src/common/branch-scope/system-branch';
import { UserType } from 'src/common/enum/user-type.enum';
import { hash } from 'bcryptjs';
import { ClassEntity } from 'src/modules/class/class.entity';
import { EnrollmentEntity } from 'src/modules/enrollment/enrollment.entity';
import { StudentStatusHistoryEntity } from 'src/modules/student-status-history/student-status-history.entity';
import {
  AccountProvisioningService,
  STUDENT_INITIAL_PASSWORD,
} from 'src/modules/user-account/account-provisioning.service';
import { ConvertPotentialCandidateDto } from './dto/convert-potential-candidate.dto';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { assertCanMutateRecord } from 'src/modules/permission/record-ownership';
import {
  POTENTIAL_CANDIDATE_DELETE_PERMISSION,
  POTENTIAL_CANDIDATE_UPDATE_PERMISSION,
} from './potential-candidate.permissions';

/** Ngoài admin: thấy lead mình phụ trách (Sale) hoặc lead do mình tạo. */
const OWN_CANDIDATE_SCOPE = (alias: string) =>
  `(${alias}.assignedSaleUserId = :saleUserId OR ${alias}.createdBy = :saleUserId)`;
import { BranchEntity } from 'src/modules/branch/branch.entity';
import { NotificationEntity } from 'src/modules/notification/notification.entity';
import { StudentGuardianEntity } from 'src/modules/student-guardian/student-guardian.entity';
import { StudentEntity } from 'src/modules/student/student.entity';
import { UserAccountEntity } from 'src/modules/user-account/user-account.entity';
import { UserStatus } from 'src/modules/user-account/user-account.enum';
import {
  Brackets,
  DataSource,
  EntityManager,
  IsNull,
  QueryFailedError,
} from 'typeorm';
import { resolveStudentSale } from '../student/student-sale.helper';
import {
  CreatePotentialCandidateDto,
  PRIMARY_GUARDIANS,
} from './dto/create-potential-candidate.dto';
import { GetPotentialCandidateOptionsDto } from './dto/get-potential-candidate-options.dto';
import {
  GetPotentialCandidateDto,
  SortOrder,
} from './dto/get-potential-candidate.dto';
import { UpdatePotentialCandidateDto } from './dto/update-potential-candidate.dto';
import { CreatePublicRegistrationDto } from './dto/public-registration.dto';

const MAX_CODE_RETRIES = 3;
/** Nguồn ghi trong note của ứng viên do phụ huynh tự đăng ký. */
export const PUBLIC_REGISTRATION_SOURCE = 'Website';
/** Giới hạn mỗi IP (theo từng worker) để chặn gửi hàng loạt. */
const PUBLIC_REGISTRATION_LIMIT = { max: 5, windowMs: 15 * 60 * 1000 };

type GuardianKind = (typeof PRIMARY_GUARDIANS)[number];

interface GuardianInput {
  kind: GuardianKind;
  name: string | null;
  phone: string | null;
  relationship: string;
}

@Injectable()
export class PotentialCandidateService extends BaseService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly accounts: AccountProvisioningService = new AccountProvisioningService(),
  ) {
    super();
  }

  /** Sale chỉ chuyển lead mình phụ trách/tạo; admin chi nhánh chuyển mọi lead trong chi nhánh. */
  private assertCanConvert(user: JwtPayload, student: StudentEntity) {
    if (user.userType === UserType.ADMIN) return;
    if (
      user.userType === UserType.KINH_DOANH &&
      (student.assignedSaleUserId === user.userId ||
        student.createdBy === user.userId)
    )
      return;
    throw new ForbiddenException(
      'Chỉ Sale phụ trách lead hoặc admin chi nhánh được chuyển lead thành học viên.',
    );
  }

  /** Lớp xác định được duy nhất chi nhánh qua phòng/giáo viên/lịch học (lớp không có branch_id). */
  private readonly classBranchesSql = `
    SELECT DISTINCT branch_id FROM (
      SELECT room.branch_id FROM class_room link JOIN room ON room.id = link.room_id WHERE link.class_id = c.id
      UNION SELECT staff.branch_id FROM class_staff link JOIN staff ON staff.id = link.staff_id WHERE link.class_id = c.id
      UNION SELECT s.branch_id FROM schedule s WHERE s.class_id = c.id
    ) branches`;

  private async loadTrialCandidate(
    manager: EntityManager,
    id: string,
    lock = false,
  ) {
    const student = await manager.getRepository(StudentEntity).findOne({
      where: { id, status: StudentStatus.TRIAL, deletedAt: IsNull() },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!student) this.throwCandidateNotFound();
    return student;
  }

  async getConvertClassOptions(id: string, user: JwtPayload) {
    const student = await this.loadTrialCandidate(this.dataSource.manager, id);
    this.assertCanConvert(user, student);
    const rows = await this.dataSource.query<
      Array<{
        id: string;
        code: string;
        name: string;
        courseId: string;
        courseName: string;
        startDate: string;
        endDate: string;
        status: string;
        maxSize: number;
        occupied: string;
        weeklySchedule: unknown;
        nextSessions: Array<{ startAt: string; endAt: string }> | null;
      }>
    >(
      `SELECT c.id, c.code, c.name, c.course_id AS "courseId", course.name AS "courseName",
              c.start_date AS "startDate", c.end_date AS "endDate", c.status, c.max_size AS "maxSize",
              (SELECT count(*) FROM enrollment e WHERE e.class_id = c.id AND e.is_current) AS occupied,
              c.planned_schedule->'weeklySchedule' AS "weeklySchedule",
              (SELECT json_agg(json_build_object('startAt', s.start_at, 'endAt', s.end_at) ORDER BY s.start_at)
                 FROM (SELECT start_at, end_at FROM schedule
                        WHERE class_id = c.id AND cancelled_at IS NULL AND start_at >= now()
                        ORDER BY start_at LIMIT 3) s) AS "nextSessions"
         FROM class c JOIN course ON course.id = c.course_id
        WHERE c.deleted_at IS NULL AND LOWER(c.status) IN ('active', 'upcoming')
          AND c.end_date >= CURRENT_DATE
          AND $1::uuid IN (${this.classBranchesSql})
          AND NOT EXISTS (SELECT 1 FROM (${this.classBranchesSql}) other WHERE other.branch_id <> $1::uuid)
        ORDER BY course.name, c.start_date, c.name`,
      [student.branchId],
    );
    return rows.map((row) => ({
      ...row,
      occupied: Number(row.occupied),
      weeklySchedule: Array.isArray(row.weeklySchedule)
        ? row.weeklySchedule
        : [],
      nextSessions: row.nextSessions ?? [],
    }));
  }

  /**
   * Chuyển lead thành học viên trong một giao dịch: xếp lớp, Học thử → Đang học, tạo tài khoản học sinh.
   * Giữ nguyên bản ghi (mã HV, ghi chú đăng ký, phụ huynh, Sale).
   */
  async convertToStudent(
    id: string,
    dto: ConvertPotentialCandidateDto,
    user: JwtPayload,
  ) {
    const email = this.accounts.accountEmail(dto.email);
    const passwordHash = await hash(STUDENT_INITIAL_PASSWORD, 12);
    return this.dataSource.transaction(async (manager) => {
      const student = await this.loadTrialCandidate(manager, id, true);
      this.assertCanConvert(user, student);
      if (
        await manager
          .getRepository(UserAccountEntity)
          .existsBy({ studentId: id })
      )
        throw new ConflictException('Học viên đã có tài khoản đăng nhập.');
      await this.accounts.assertAccountEmailAvailable(manager, email);
      // Khóa lớp như luồng ghi danh/chuyển lớp để không vượt sĩ số khi chuyển đồng thời.
      const classroom = await manager.getRepository(ClassEntity).findOne({
        where: { id: dto.classId, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!classroom) throw new NotFoundException('Lớp học không tồn tại.');
      if (
        !['active', 'upcoming'].includes(classroom.status.toLowerCase()) ||
        classroom.endDate < dto.enrolledAt
      )
        throw new ConflictException('Lớp không còn nhận học viên.');
      const branches = await manager.query<Array<{ branch_id: string }>>(
        `SELECT branch_id FROM (SELECT $1::uuid AS id) c, LATERAL (${this.classBranchesSql}) b`,
        [classroom.id],
      );
      if (
        !branches.some((item) => item.branch_id === student.branchId) ||
        branches.some((item) => item.branch_id !== student.branchId)
      )
        throw new ConflictException('Lớp phải thuộc cùng cơ sở với học viên.');
      const enrollmentRepo = manager.getRepository(EnrollmentEntity);
      const occupied = await enrollmentRepo.countBy({
        classId: classroom.id,
        isCurrent: true,
      });
      if (classroom.maxSize <= 0 || occupied >= classroom.maxSize)
        throw new ConflictException('Lớp đã đủ sĩ số.');
      const enrollment = await enrollmentRepo.save(
        enrollmentRepo.create({
          studentId: id,
          classId: classroom.id,
          enrolledAt: dto.enrolledAt,
          status: 'active',
          isCurrent: true,
          createdBy: user.userId,
        }),
      );
      student.status = StudentStatus.ACTIVE;
      student.email = email;
      student.enrollmentDate = dto.enrolledAt;
      student.updatedBy = user.userId;
      await manager.getRepository(StudentEntity).save(student);
      const historyRepo = manager.getRepository(StudentStatusHistoryEntity);
      await historyRepo.save(
        historyRepo.create({
          studentId: id,
          fromStatus: StudentStatus.TRIAL,
          toStatus: StudentStatus.ACTIVE,
          fromDate: dto.enrolledAt,
          reason: `Chuyển lead thành học viên, xếp lớp ${classroom.name}`,
          actorId: user.userId,
          createdBy: user.userId,
        }),
      );
      await this.accounts.createLinkedAccount(
        manager,
        { studentId: id },
        { email, passwordHash },
        user,
      );
      return {
        id: student.id,
        code: student.code,
        status: student.status,
        email,
        enrollmentId: enrollment.id,
        classId: classroom.id,
        className: classroom.name,
      };
    });
  }

  async getSummary(user: JwtPayload) {
    const queryBuilder = this.dataSource
      .getRepository(StudentEntity)
      .createQueryBuilder('student')
      .select(`COUNT(*) FILTER (WHERE student.status = :trialStatus)`, 'lead')
      .addSelect(
        `COUNT(*) FILTER (WHERE student.status = :activeStatus)`,
        'studying',
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE student.status = :reservedStatus)`,
        'reserved',
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE student.status = :stoppedStatus)`,
        'stopped',
      )
      .where('student.deletedAt IS NULL')
      .setParameters({
        trialStatus: StudentStatus.TRIAL,
        activeStatus: StudentStatus.ACTIVE,
        reservedStatus: StudentStatus.RESERVED,
        stoppedStatus: StudentStatus.STOPPED,
      });

    if (!isAdministrator(user.userType)) {
      queryBuilder.andWhere(OWN_CANDIDATE_SCOPE('student'), {
        saleUserId: user.userId,
      });
    }

    const result = await queryBuilder.getRawOne<{
      lead: string;
      studying: string;
      reserved: string;
      stopped: string;
    }>();

    return {
      lead: Number(result?.lead ?? 0),
      studying: Number(result?.studying ?? 0),
      reserved: Number(result?.reserved ?? 0),
      stopped: Number(result?.stopped ?? 0),
    };
  }

  async getOptions(query: GetPotentialCandidateOptionsDto, user: JwtPayload) {
    if (!isAdministrator(user.userType)) {
      const account = await this.dataSource
        .getRepository(UserAccountEntity)
        .findOne({ where: { id: user.userId }, relations: { staff: true } });
      if (account?.staff?.branchId !== query.branchId) {
        throw new ForbiddenException(
          'Bạn không có quyền xem ứng viên của chi nhánh này',
        );
      }
    }

    const qb = this.dataSource
      .getRepository(StudentEntity)
      .createQueryBuilder('candidate')
      .leftJoin(
        StudentGuardianEntity,
        'guardian',
        'guardian.studentId = candidate.id AND guardian.isPrimary = true',
      )
      .select('candidate.id', 'id')
      .addSelect('candidate.name', 'name')
      .addSelect('candidate.note', 'note')
      .addSelect('COALESCE(guardian.phone, candidate.phone)', 'parentPhone')
      .where('candidate.branchId = :branchId', { branchId: query.branchId })
      .andWhere('candidate.status = :status', { status: 'trial' })
      .andWhere('candidate.deletedAt IS NULL');

    if (!isAdministrator(user.userType)) {
      qb.andWhere(OWN_CANDIDATE_SCOPE('candidate'), {
        saleUserId: user.userId,
      });
    }
    const keyword = query.q?.trim();
    if (keyword) {
      qb.andWhere(
        new Brackets((nested) => {
          nested
            .where('candidate.name ILIKE :keyword', {
              keyword: `%${keyword}%`,
            })
            .orWhere('candidate.phone ILIKE :keyword', {
              keyword: `%${keyword}%`,
            })
            .orWhere('guardian.phone ILIKE :keyword', {
              keyword: `%${keyword}%`,
            });
        }),
      );
    }

    const rows = await qb
      .orderBy('candidate.createdAt', 'DESC')
      .take(query.limit)
      .getRawMany<{
        id: string;
        name: string;
        note: string | null;
        parentPhone: string | null;
      }>();
    return rows.map((row) => {
      const metadata = this.parseCandidateNote(row.note);
      return {
        id: row.id,
        name: row.name,
        parentPhone: row.parentPhone,
        customerId: metadata.customerId ?? null,
        status: metadata.candidateStatus ?? 'Mới',
      };
    });
  }

  async findAll(query: GetPotentialCandidateDto, user: JwtPayload) {
    const { page, pageSize, sortBy, sortOrder } = query;
    const sortColumns = {
      createdAt: 'candidate.createdAt',
      updatedAt: 'candidate.updatedAt',
      name: 'candidate.name',
      code: 'candidate.code',
    } as const;

    const queryBuilder = this.dataSource
      .getRepository(StudentEntity)
      .createQueryBuilder('candidate')
      .leftJoinAndMapMany(
        'candidate.guardians',
        StudentGuardianEntity,
        'guardian',
        'guardian.studentId = candidate.id',
      )
      .where('candidate.status = :status', { status: 'trial' })
      .andWhere('candidate.deletedAt IS NULL');

    if (!isAdministrator(user.userType)) {
      queryBuilder.andWhere(OWN_CANDIDATE_SCOPE('candidate'), {
        saleUserId: user.userId,
      });
    }

    const [records, total] = await queryBuilder
      .orderBy(
        sortColumns[sortBy],
        sortOrder === SortOrder.ASC ? 'ASC' : 'DESC',
      )
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return { page, size: pageSize, total, data: records };
  }

  async create(dto: CreatePotentialCandidateDto, user: JwtPayload) {
    const birthDate = this.resolveBirthDate(dto);
    const guardianInputs = this.resolveGuardians(dto);

    for (let attempt = 1; attempt <= MAX_CODE_RETRIES; attempt++) {
      try {
        return await this.dataSource.transaction(async (manager) => {
          const creator = await this.getCreatorStaff(manager, user.userId);
          const branchId = creator.branchId;
          const code = await this.generateStudentCode(manager);
          const studentRepo = manager.getRepository(StudentEntity);
          const student = await studentRepo.save(
            studentRepo.create({
              code,
              branchId,
              name: dto.name.trim(),
              gender: dto.gender,
              birthDate: birthDate.value,
              birthDateEstimated: birthDate.estimated,
              phone: this.optional(dto.phone),
              email: this.optional(dto.email),
              school: this.optional(dto.school),
              className: this.optional(dto.className),
              address: this.optional(dto.address),
              status: StudentStatus.TRIAL,
              assignedSaleUserId: await resolveStudentSale(
                manager,
                user,
                branchId,
                dto.assignedSaleUserId,
                true,
              ),
              note: this.optional(dto.note),
              createdBy: user.userId,
            }),
          );

          const guardianRepo = manager.getRepository(StudentGuardianEntity);
          const guardians = await guardianRepo.save(
            guardianInputs.map((guardian) =>
              guardianRepo.create({
                studentId: student.id,
                name: guardian.name!.trim(),
                phone: guardian.phone!.trim(),
                relationship: guardian.relationship,
                isPrimary:
                  guardian.kind === this.primaryGuardian(dto, guardianInputs),
                createdBy: user.userId,
              }),
            ),
          );

          await this.notifyBranchAdmins(
            manager,
            student,
            creator.name,
            user.userId,
          );

          return { ...student, guardians };
        });
      } catch (error) {
        if (this.isUniqueConflict(error) && attempt < MAX_CODE_RETRIES) {
          continue;
        }
        if (this.isUniqueConflict(error)) {
          throw new ConflictException(
            'Không thể sinh mã học viên duy nhất sau 3 lần thử.',
          );
        }
        throw error;
      }
    }

    throw new ConflictException('Không thể sinh mã học viên.');
  }

  private readonly publicRegistrationHits = new Map<string, number[]>();

  /** Cơ sở đang hoạt động (không gồm chi nhánh demo) cho phiếu đăng ký công khai. */
  async getPublicRegistrationOptions() {
    const branches = await this.dataSource.getRepository(BranchEntity).find({
      select: { id: true, name: true, code: true, status: true },
      order: { name: 'ASC' },
    });
    return {
      branches: branches
        .filter((branch) => this.isPublicBranch(branch))
        .map(({ id, name }) => ({ id, name })),
    };
  }

  /**
   * Phụ huynh tự đăng ký: tạo ứng viên nguồn Website, chưa gán Sale (hiển thị là "Hệ thống").
   * Không trả mã/ID ra ngoài; bot (ô ẩn) và đăng ký trùng trong 24 giờ chỉ nhận phản hồi thành công.
   */
  async createPublicRegistration(dto: CreatePublicRegistrationDto, ip: string) {
    this.assertPublicRegistrationRate(ip);
    if (dto.website?.trim()) return { received: true };
    if (dto.birthDate && dto.birthDate > new Date().toISOString().slice(0, 10))
      throw new BadRequestException('Ngày sinh không được ở tương lai.');
    const branch = await this.dataSource
      .getRepository(BranchEntity)
      .findOne({ where: { id: dto.branchId } });
    if (!branch || !this.isPublicBranch(branch))
      throw new BadRequestException('Cơ sở không hợp lệ.');
    // Phiếu vào chi nhánh "Hệ thống" (chỉ super admin thấy); cơ sở phụ huynh chọn chỉ là nguyện vọng,
    // super admin chuyển ứng viên về chi nhánh thật sau.
    const systemBranch = await this.dataSource
      .getRepository(BranchEntity)
      .findOne({ where: { code: SYSTEM_BRANCH_CODE } });
    if (!systemBranch)
      throw new ServiceUnavailableException(
        'Chưa cấu hình chi nhánh Hệ thống để nhận đăng ký.',
      );
    const phone = dto.phone.trim();
    const studentName = dto.studentName.trim();

    for (let attempt = 1; attempt <= MAX_CODE_RETRIES; attempt++) {
      try {
        await this.dataSource.transaction(async (manager) => {
          const duplicate = await manager
            .getRepository(StudentGuardianEntity)
            .createQueryBuilder('guardian')
            .innerJoin(
              StudentEntity,
              'student',
              'student.id = guardian.studentId',
            )
            .where('guardian.phone = :phone', { phone })
            .andWhere('student.branchId = :branchId', {
              branchId: systemBranch.id,
            })
            .andWhere('LOWER(student.name) = LOWER(:studentName)', {
              studentName,
            })
            .andWhere('student.createdAt > :since', {
              since: new Date(Date.now() - 24 * 60 * 60 * 1000),
            })
            .getExists();
          if (duplicate) return;
          const studentRepo = manager.getRepository(StudentEntity);
          const student = await studentRepo.save(
            studentRepo.create({
              code: await this.generateStudentCode(manager),
              branchId: systemBranch.id,
              name: studentName,
              birthDate: dto.birthDate ?? null,
              birthDateEstimated: false,
              email: this.optional(dto.email),
              school: this.optional(dto.school),
              className: this.optional(dto.grade),
              status: StudentStatus.TRIAL,
              assignedSaleUserId: null,
              note: JSON.stringify({
                source: PUBLIC_REGISTRATION_SOURCE,
                candidateStatus: 'Mới',
                programs: dto.programs?.map((item) => item.trim()) ?? [],
                message: this.optional(dto.message),
                preferredBranchId: branch.id,
                preferredBranchName: branch.name,
              }),
            }),
          );
          const guardianRepo = manager.getRepository(StudentGuardianEntity);
          await guardianRepo.save(
            guardianRepo.create({
              studentId: student.id,
              name: dto.parentName.trim(),
              phone,
              relationship: 'other',
              isPrimary: true,
            }),
          );
          // Chi nhánh "Hệ thống" chỉ super admin thấy nên chỉ báo cho super admin.
          await this.notifyBranchAdmins(
            manager,
            student,
            'Phụ huynh (đăng ký online)',
            undefined,
            'SUPER_ADMIN',
          );
        });
        return { received: true };
      } catch (error) {
        if (this.isUniqueConflict(error) && attempt < MAX_CODE_RETRIES)
          continue;
        throw error;
      }
    }
    throw new ConflictException('Không thể sinh mã học viên.');
  }

  private isPublicBranch(branch: Pick<BranchEntity, 'code' | 'status'>) {
    return (
      branch.status?.toLowerCase() === 'active' &&
      branch.code !== SYSTEM_BRANCH_CODE &&
      !branch.code?.startsWith(DEMO_BRANCH_CODE_PATTERN.replace('%', ''))
    );
  }

  private assertPublicRegistrationRate(ip: string) {
    const now = Date.now();
    const hits = (this.publicRegistrationHits.get(ip) ?? []).filter(
      (time) => now - time < PUBLIC_REGISTRATION_LIMIT.windowMs,
    );
    if (hits.length >= PUBLIC_REGISTRATION_LIMIT.max)
      throw new HttpException(
        'Bạn gửi quá nhiều phiếu đăng ký. Vui lòng thử lại sau ít phút.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    hits.push(now);
    this.publicRegistrationHits.set(ip, hits);
    if (this.publicRegistrationHits.size > 10_000)
      this.publicRegistrationHits.clear();
  }

  /** Admin xem mọi ứng viên; người khác xem lead mình phụ trách hoặc do mình tạo. */
  async findOne(id: string, user: JwtPayload) {
    const student = await this.dataSource.getRepository(StudentEntity).findOne({
      where: { id, status: StudentStatus.TRIAL, deletedAt: IsNull() },
    });
    if (!student) this.throwCandidateNotFound();
    if (
      !isAdministrator(user.userType) &&
      student.assignedSaleUserId !== user.userId &&
      student.createdBy !== user.userId
    ) {
      throw new ForbiddenException('Ứng viên không thuộc Sale đang đăng nhập.');
    }
    const guardians = await this.dataSource
      .getRepository(StudentGuardianEntity)
      .find({ where: { studentId: id } });
    return { ...student, guardians };
  }

  async update(id: string, dto: UpdatePotentialCandidateDto, user: JwtPayload) {
    return this.dataSource.transaction(async (manager) => {
      const studentRepo = manager.getRepository(StudentEntity);
      const student = await studentRepo.findOne({
        where: { id, status: StudentStatus.TRIAL, deletedAt: IsNull() },
      });
      if (!student) this.throwCandidateNotFound();
      // Người tạo mặc định được sửa; Sale phụ trách cần quyền sửa lead; người khác cần thêm record.manageOthers.
      await assertCanMutateRecord(manager, user, {
        createdBy: student.createdBy,
        permissions: ['student.update', POTENTIAL_CANDIDATE_UPDATE_PERMISSION],
        allowOthers: student.assignedSaleUserId === user.userId,
        message: 'Ứng viên không thuộc Sale đang đăng nhập.',
      });

      if (dto.assignedSaleUserId !== undefined) {
        student.assignedSaleUserId = await resolveStudentSale(
          manager,
          user,
          student.branchId,
          dto.assignedSaleUserId,
          false,
        );
      }
      if (dto.name !== undefined) student.name = dto.name.trim();
      if (dto.gender !== undefined) student.gender = dto.gender;
      if (dto.birthDate !== undefined || dto.birthYear !== undefined) {
        const birthDate = this.resolveBirthDate({
          name: dto.name ?? student.name,
          gender:
            dto.gender ??
            (student.gender as CreatePotentialCandidateDto['gender']),
          birthDate: dto.birthDate,
          birthYear: dto.birthYear,
        });
        student.birthDate = birthDate.value;
        student.birthDateEstimated = birthDate.estimated;
      }

      const optionalFields = [
        'phone',
        'email',
        'school',
        'className',
        'address',
        'note',
      ] as const;
      for (const field of optionalFields) {
        if (dto[field] !== undefined)
          student[field] = this.optional(dto[field]);
      }
      student.updatedBy = user.userId;

      const guardianRepo = manager.getRepository(StudentGuardianEntity);
      let guardians = await guardianRepo.find({ where: { studentId: id } });
      if (this.hasGuardianChanges(dto)) {
        const merged = this.mergeGuardianData(dto, student, guardians);
        const guardianInputs = this.resolveGuardians(merged);
        await guardianRepo.delete({ studentId: id });
        guardians = await guardianRepo.save(
          guardianInputs.map((guardian) =>
            guardianRepo.create({
              studentId: id,
              name: guardian.name!.trim(),
              phone: guardian.phone!.trim(),
              relationship: guardian.relationship,
              isPrimary:
                guardian.kind === this.primaryGuardian(merged, guardianInputs),
              createdBy: user.userId,
              updatedBy: user.userId,
            }),
          ),
        );
      }

      const saved = await studentRepo.save(student);
      return { ...saved, guardians };
    });
  }

  async remove(id: string, user: JwtPayload) {
    return this.dataSource.transaction(async (manager) => {
      const studentRepo = manager.getRepository(StudentEntity);
      const student = await studentRepo.findOne({
        where: { id, status: StudentStatus.TRIAL, deletedAt: IsNull() },
      });
      if (!student) this.throwCandidateNotFound();
      // Người tạo mặc định được xóa; lead của người khác cần quyền xóa và record.manageOthers.
      await assertCanMutateRecord(manager, user, {
        createdBy: student.createdBy,
        permissions: ['student.delete', POTENTIAL_CANDIDATE_DELETE_PERMISSION],
        message: 'Chỉ người tạo ứng viên hoặc admin được xóa ứng viên này.',
      });

      student.deletedAt = new Date();
      student.updatedBy = user.userId;
      const saved = await studentRepo.save(student);
      const guardians = await manager
        .getRepository(StudentGuardianEntity)
        .find({ where: { studentId: id } });
      return { ...saved, guardians };
    });
  }

  private async getCreatorStaff(
    manager: EntityManager,
    userId: string,
  ): Promise<{ branchId: string; name: string }> {
    const account = await manager.getRepository(UserAccountEntity).findOne({
      where: { id: userId },
      relations: { staff: true },
    });
    if (!account?.staff?.branchId) {
      throw new UnprocessableEntityException(
        'Tài khoản người tạo chưa được gắn với nhân sự và chi nhánh.',
      );
    }
    return { branchId: account.staff.branchId, name: account.staff.name };
  }

  /**
   * Báo cho admin của chi nhánh khi có ứng viên mới. Ghi trong cùng transaction tạo ứng viên
   * nên rollback cùng nhau; người tạo (kể cả khi là admin) không tự nhận thông báo.
   */
  private async notifyBranchAdmins(
    manager: EntityManager,
    student: StudentEntity,
    creatorName: string,
    creatorUserId?: string,
    recipientType: 'ADMIN' | 'SUPER_ADMIN' = 'ADMIN',
  ): Promise<void> {
    const global = recipientType === 'SUPER_ADMIN';
    const accounts = await manager.getRepository(UserAccountEntity).find({
      where: {
        status: UserStatus.ACTIVE,
        lockedAt: IsNull(),
        staff: global
          ? { deletedAt: IsNull() }
          : { branchId: student.branchId, deletedAt: IsNull() },
      },
      relations: { staff: true },
    });
    // Cùng quy tắc chuẩn hóa loại nhân sự với AuthService.resolveUserType.
    const admins = accounts.filter(
      (account) =>
        account.id !== creatorUserId &&
        account.staff?.status?.toLowerCase() === 'active' &&
        account.staff.type
          ?.trim()
          .toUpperCase()
          .replace(/[\s-]+/g, '_') === recipientType,
    );
    if (!admins.length) return;
    const notificationRepo = manager.getRepository(NotificationEntity);
    await notificationRepo.save(
      admins.map((admin) =>
        notificationRepo.create({
          userId: admin.id,
          // Super admin là tài khoản toàn hệ thống: để guard tự suy phạm vi (NULL).
          ...(global ? {} : { scopeBranchId: student.branchId }),
          type: 'candidate',
          title: 'Ứng viên tiềm năng mới',
          content: `${creatorName} vừa thêm ứng viên ${student.name} (${student.code}).`,
          targetPath: `/students?search=${encodeURIComponent(student.code)}`,
          createdBy: creatorUserId,
        }),
      ),
    );
  }

  private async generateStudentCode(manager: EntityManager): Promise<string> {
    // Mã HV unique toàn hệ thống nhưng RLS chỉ cho thấy học viên trong chi nhánh (và ẩn lead "Hệ thống"),
    // nên lấy số kế tiếp qua hàm tra cứu trên mọi chi nhánh.
    const rows = await manager.query<Array<{ nextNumber: string }>>(
      `SELECT branch_security.next_student_code_number()::text AS "nextNumber"`,
    );
    const nextNumber = rows[0]?.nextNumber ?? '1';
    return `HV${nextNumber.padStart(6, '0')}`;
  }

  private resolveBirthDate(dto: CreatePotentialCandidateDto): {
    value: string | null;
    estimated: boolean;
  } {
    if (dto.birthDate) {
      const year = Number(dto.birthDate.slice(0, 4));
      if (dto.birthYear !== undefined && dto.birthYear !== year) {
        throw new BadRequestException(
          'birthYear không khớp với năm trong birthDate.',
        );
      }
      if (dto.birthDate > new Date().toISOString().slice(0, 10)) {
        throw new BadRequestException('birthDate không được ở tương lai.');
      }
      return { value: dto.birthDate, estimated: false };
    }
    if (dto.birthYear !== undefined) {
      return { value: `${dto.birthYear}-01-01`, estimated: true };
    }
    return { value: null, estimated: false };
  }

  private resolveGuardians(dto: CreatePotentialCandidateDto): GuardianInput[] {
    const candidates: GuardianInput[] = [
      {
        kind: 'father',
        name: this.optional(dto.fatherName),
        phone: this.optional(dto.fatherPhone),
        relationship: 'father',
      },
      {
        kind: 'mother',
        name: this.optional(dto.motherName),
        phone: this.optional(dto.motherPhone),
        relationship: 'mother',
      },
      {
        kind: 'other',
        name: this.optional(dto.parentInfo),
        phone: this.optional(dto.parentPhone),
        relationship: 'other',
      },
    ];

    for (const guardian of candidates) {
      if (Boolean(guardian.name) !== Boolean(guardian.phone)) {
        throw new BadRequestException(
          `Thông tin ${guardian.relationship} phải có đủ họ tên và số điện thoại.`,
        );
      }
    }

    const guardians = candidates.filter(
      (guardian) => guardian.name && guardian.phone,
    );
    if (!guardians.length) {
      throw new BadRequestException(
        'Phải có ít nhất một người giám hộ với đầy đủ họ tên và số điện thoại.',
      );
    }
    if (
      dto.primaryGuardian &&
      !guardians.some((guardian) => guardian.kind === dto.primaryGuardian)
    ) {
      throw new BadRequestException(
        'Người giám hộ chính không có đầy đủ thông tin.',
      );
    }
    return guardians;
  }

  private hasGuardianChanges(dto: UpdatePotentialCandidateDto): boolean {
    return [
      'fatherName',
      'fatherPhone',
      'motherName',
      'motherPhone',
      'parentInfo',
      'parentPhone',
      'primaryGuardian',
    ].some((field) => field in dto);
  }

  private mergeGuardianData(
    dto: UpdatePotentialCandidateDto,
    student: StudentEntity,
    guardians: StudentGuardianEntity[],
  ): CreatePotentialCandidateDto {
    const byRelationship = new Map(
      guardians.map((guardian) => [guardian.relationship, guardian]),
    );
    const father = byRelationship.get('father');
    const mother = byRelationship.get('mother');
    const other = byRelationship.get('other');
    const primary = guardians.find((guardian) => guardian.isPrimary);

    return {
      name: dto.name ?? student.name,
      gender:
        dto.gender ?? (student.gender as CreatePotentialCandidateDto['gender']),
      fatherName: father?.name,
      fatherPhone: father?.phone,
      motherName: mother?.name,
      motherPhone: mother?.phone,
      parentInfo: other?.name,
      parentPhone: other?.phone,
      primaryGuardian: primary?.relationship as
        (typeof PRIMARY_GUARDIANS)[number] | undefined,
      ...dto,
    };
  }

  private throwCandidateNotFound(): never {
    throw new NotFoundException('Ứng viên tiềm năng không tồn tại.');
  }

  private primaryGuardian(
    dto: CreatePotentialCandidateDto,
    guardians: GuardianInput[],
  ): GuardianKind {
    return dto.primaryGuardian ?? guardians[0].kind;
  }

  private optional(value?: string): string | null {
    const normalized = value?.trim();
    return normalized ? normalized : null;
  }

  private parseCandidateNote(note: string | null): {
    customerId?: string;
    candidateStatus?: string;
  } {
    if (!note) return {};
    try {
      const value: unknown = JSON.parse(note);
      if (!value || typeof value !== 'object' || Array.isArray(value))
        return {};
      const record = value as Record<string, unknown>;
      return {
        customerId:
          typeof record.customerId === 'string' ? record.customerId : undefined,
        candidateStatus:
          typeof record.candidateStatus === 'string'
            ? record.candidateStatus
            : undefined,
      };
    } catch {
      return {};
    }
  }

  private isUniqueConflict(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) return false;
    return (error.driverError as { code?: string }).code === '23505';
  }
}
