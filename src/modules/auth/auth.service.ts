import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { randomUUID } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { ERROR_MESSAGES } from 'src/common/constant/error-messages.constant';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { UserType } from 'src/common/enum/user-type.enum';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { EntityTarget, Repository } from 'typeorm';
import { BranchEntity } from '../branch/branch.entity';
import { DepartmentEntity } from '../department/department.entity';
import { PositionEntity } from '../position/position.entity';
import { SpecialtyEntity } from '../specialty/specialty.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { UserStatus } from '../user-account/user-account.enum';
import { UserRoleEntity } from '../user-role/user-role.entity';
import { hasGlobalRole } from '../permission/role-permission.query';
import {
  HR_SCHEDULER_ROLE,
  SUPER_HRM_ROLE,
} from '../work-shifts/work-shift.permissions';
import { ChangeStaffPasswordDto } from './dto/change-staff-password.dto';
import { ChangeStudentPasswordDto } from './dto/change-student-password.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService extends BaseService {
  constructor(
    @InjectRepository(UserAccountEntity)
    private readonly userRepo: Repository<UserAccountEntity>,
    @InjectRepository(UserRoleEntity)
    private readonly userRoleRepo: Repository<UserRoleEntity>,
  ) {
    super();
  }

  async securityCapabilities() {
    try {
      const rows: { ready: boolean }[] = await this.userRepo.manager.query(
        'SELECT branch_security.ready() AS ready',
      );
      const names = this.userRepo.manager.connection.entityMetadatas.map(
        (m) => m.tableName,
      );
      const covered: { n: number }[] = await this.userRepo.manager.query(
        'SELECT count(*)::int n FROM branch_security.protected_table WHERE name=ANY($1::text[])',
        [names],
      );
      return {
        adminBranchScope: 'postgres-rls-v1',
        ready: rows[0]?.ready === true && covered[0]?.n === new Set(names).size,
      };
    } catch {
      return { adminBranchScope: 'postgres-rls-v1', ready: false };
    }
  }

  async changeStudentPassword(
    payload: JwtPayload,
    dto: ChangeStudentPasswordDto,
  ) {
    if (payload.userType !== UserType.STUDENT)
      throw new ForbiddenException('Chức năng dành cho học sinh');
    const user = await this.userRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.student', 'student')
      .where('user.id = :id', { id: payload.userId })
      .getOne();
    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      user.lockedAt ||
      !user.student ||
      user.student.deletedAt ||
      user.student.status !== StudentStatus.ACTIVE
    )
      throw new ForbiddenException('Tài khoản học sinh không hoạt động');
    return this.replacePassword(user, dto);
  }

  /** Hồ sơ của nhân viên đang đăng nhập; SUPER_HRM không gắn nhân sự nên các trường nhân sự là null. */
  async staffProfile(payload: JwtPayload) {
    if (payload.userType === UserType.STUDENT)
      throw new ForbiddenException('Chức năng dành cho nhân viên');
    const user = await this.userRepo.findOne({
      where: { id: payload.userId },
      relations: { staff: true },
    });
    if (!user || user.status !== UserStatus.ACTIVE || user.lockedAt)
      throw new ForbiddenException('Tài khoản nhân viên không hoạt động');
    const staff = user.staff;
    const manager = this.userRepo.manager;
    const nameOf = async (
      entity: EntityTarget<{ id: string; name: string }>,
      id?: string | null,
    ) =>
      id
        ? ((await manager.getRepository(entity).findOneBy({ id }))?.name ??
          null)
        : null;
    const [branchName, departmentName, positionName, specialtyName] =
      await Promise.all([
        nameOf(BranchEntity, staff?.branchId),
        nameOf(DepartmentEntity, staff?.departmentId),
        nameOf(PositionEntity, staff?.positionId),
        nameOf(SpecialtyEntity, staff?.specialtyId),
      ]);
    return {
      userId: user.id,
      email: user.email,
      userType: payload.userType,
      lastLoginAt: user.lastLoginAt ?? null,
      staffId: staff?.id ?? null,
      code: staff?.code ?? null,
      name: staff?.name ?? null,
      phone: staff?.phone ?? null,
      gender: staff?.gender ?? null,
      birthDate: staff?.birthDate ?? null,
      startDate: staff?.startDate ?? null,
      status: staff?.status ?? null,
      branchName,
      departmentName,
      positionName,
      specialtyName,
    };
  }

  async changeStaffPassword(payload: JwtPayload, dto: ChangeStaffPasswordDto) {
    if (payload.userType === UserType.STUDENT)
      throw new ForbiddenException('Chức năng dành cho nhân viên');
    const user = await this.userRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.staff', 'staff')
      .where('user.id = :id', { id: payload.userId })
      .getOne();
    // SUPER_HRM không gắn nhân sự; tài khoản có nhân sự thì nhân sự phải còn hoạt động.
    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      user.lockedAt ||
      user.studentId ||
      (user.staff &&
        (user.staff.deletedAt || user.staff.status.toLowerCase() !== 'active'))
    )
      throw new ForbiddenException('Tài khoản nhân viên không hoạt động');
    return this.replacePassword(user, dto);
  }

  /** Đổi mật khẩu và tăng tokenVersion để thu hồi mọi phiên đăng nhập hiện có. */
  private async replacePassword(
    user: UserAccountEntity,
    dto: ChangeStudentPasswordDto,
  ) {
    if (!(await compare(dto.currentPassword, user.passwordHash)))
      throw new BadRequestException('Mật khẩu hiện tại không đúng');
    if (dto.currentPassword === dto.newPassword)
      throw new ForbiddenException('Mật khẩu mới phải khác mật khẩu hiện tại');
    const result = await this.userRepo.update(
      { id: user.id, passwordHash: user.passwordHash },
      {
        passwordHash: await hash(dto.newPassword, 12),
        tokenVersion: () => '"token_version" + 1',
        updatedBy: user.id,
      },
    );
    if (!result.affected)
      throw new UnauthorizedException('Mật khẩu đã thay đổi; vui lòng thử lại');
    return { changed: true };
  }

  async login(dto: LoginDto) {
    const user = await this.userRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.staff', 'staff')
      .leftJoinAndSelect('user.student', 'student')
      .where('LOWER(user.email) = LOWER(:email)', { email: dto.email })
      .getOne();

    if (!user || !(await compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException(ERROR_MESSAGES.INVALID_CREDENTIALS);
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Tài khoản chưa được kích hoạt');
    }
    if (user.lockedAt) {
      throw new ForbiddenException('Tài khoản đã bị khóa');
    }

    const userRoles = await this.userRoleRepo.find({
      where: { userId: user.id },
      relations: { role: true },
    });
    const roles = userRoles.map(({ role }) => role.code);
    if (
      user.student &&
      (user.student.deletedAt || user.student.status !== StudentStatus.ACTIVE)
    ) {
      throw new ForbiddenException('Học sinh chưa được kích hoạt');
    }
    const userType = this.resolveUserType(
      roles,
      user.staff?.type,
      Boolean(user.student),
    );
    // Nhân sự HRM chỉ đăng nhập ứng dụng HRM (`/auth/staff/login`), không vào CRM.
    if (userType === UserType.HRM)
      throw new ForbiddenException(
        'Tài khoản nhân sự HRM chỉ đăng nhập được ứng dụng HRM',
      );
    return this.createLoginResponse(
      user.id,
      userType,
      user.staff?.branchId,
      user.tokenVersion,
    );
  }

  /** Đăng nhập chung: tài khoản gắn học sinh theo luồng học sinh, còn lại theo luồng nhân viên. */
  async portalLogin(dto: LoginDto) {
    const isStudent = await this.userRepo
      .createQueryBuilder('user')
      .innerJoin('user.student', 'student')
      .where('LOWER(user.email) = LOWER(:email)', { email: dto.email })
      .getExists();
    return isStudent ? this.studentLogin(dto) : this.staffLogin(dto);
  }

  async studentLogin(dto: LoginDto) {
    const user = await this.userRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.student', 'student')
      .where('LOWER(user.email) = LOWER(:email)', { email: dto.email })
      .getOne();

    if (!user || !(await compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException(ERROR_MESSAGES.INVALID_CREDENTIALS);
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Tài khoản chưa được kích hoạt');
    }
    if (user.lockedAt) {
      throw new ForbiddenException('Tài khoản đã bị khóa');
    }
    if (!user.student) {
      throw new ForbiddenException('Tài khoản không phải tài khoản học sinh');
    }
    if (
      user.student.deletedAt ||
      user.student.status !== StudentStatus.ACTIVE
    ) {
      throw new ForbiddenException('Học sinh chưa được kích hoạt');
    }

    return {
      ...(await this.createLoginResponse(
        user.id,
        UserType.STUDENT,
        null,
        user.tokenVersion,
      )),
      fullName: user.student.name,
    };
  }

  async staffLogin(dto: LoginDto) {
    const user = await this.userRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.staff', 'staff')
      .where('LOWER(user.email) = LOWER(:email)', { email: dto.email })
      .getOne();

    if (!user || !(await compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException(ERROR_MESSAGES.INVALID_CREDENTIALS);
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Tài khoản chưa được kích hoạt');
    }
    if (user.lockedAt) {
      throw new ForbiddenException('Tài khoản đã bị khóa');
    }

    const staff = user.staff;
    // super_hrm: tài khoản chỉ có `user` (không nhân sự, không học viên), phân lịch mọi chi nhánh.
    if (!staff && !user.student) {
      const superHrm = await hasGlobalRole(
        this.userRepo.manager,
        user.id,
        SUPER_HRM_ROLE.code,
      );
      if (superHrm)
        return {
          ...(await this.createLoginResponse(
            user.id,
            UserType.SUPER_HRM,
            null,
            user.tokenVersion,
          )),
          fullName: SUPER_HRM_ROLE.name,
        };
    }
    const branch = staff
      ? await this.userRepo.manager
          .getRepository(BranchEntity)
          .findOneBy({ id: staff.branchId })
      : null;
    if (!staff || !branch) {
      throw new ForbiddenException(
        'Tài khoản chưa được gắn với nhân sự và chi nhánh',
      );
    }
    if (staff.status.toLowerCase() !== 'active') {
      throw new ForbiddenException('Nhân viên chưa được kích hoạt');
    }
    if (branch.status.toLowerCase() !== 'active') {
      throw new ForbiddenException('Chi nhánh chưa được kích hoạt');
    }

    const userRoles = await this.userRoleRepo.find({
      where: { userId: user.id },
      relations: { role: true },
    });
    const userType = this.resolveUserType(
      userRoles.map((r) => r.role.code),
      staff.type,
    );
    const loginResponse = await this.createLoginResponse(
      user.id,
      userType,
      staff.branchId,
      user.tokenVersion,
    );

    return {
      ...loginResponse,
      branchId: staff.branchId,
      fullName: staff.name,
    };
  }

  private async createLoginResponse(
    userId: string,
    userType: UserType,
    branchId: string | null = null,
    tokenVersion = 0,
  ) {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new InternalServerErrorException('JWT_SECRET chưa được cấu hình');
    }

    const deviceId = randomUUID();
    const accessTokenExpiresIn = process.env.JWT_ACCESS_EXPIRES_IN || '30d';
    const payload: JwtPayload = {
      userId,
      userType,
      branchId: branchId ?? undefined,
      deviceId,
      tokenVersion: Number(tokenVersion),
    };
    const accessToken = jwt.sign(payload, secret, {
      expiresIn: accessTokenExpiresIn as jwt.SignOptions['expiresIn'],
    });

    await this.userRepo.update(userId, {
      lastLoginAt: new Date(),
      updatedBy: userId,
    });

    return {
      accessToken,
      userId,
      userType,
      deviceId,
      branchId: branchId ?? undefined,
      adminScope:
        userType === UserType.ADMIN
          ? 'branch'
          : userType === UserType.SUPER_ADMIN
            ? 'system'
            : undefined,
    };
  }

  private resolveUserType(
    roles: string[],
    staffType?: string,
    isStudent = false,
  ): UserType {
    if (isStudent) return UserType.STUDENT;

    const normalized = staffType
      ?.trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_');
    if (normalized === UserType.SUPER_ADMIN && !roles.includes('super_admin'))
      throw new ForbiddenException(
        'Tài khoản chưa được cấp quyền quản trị toàn hệ thống',
      );
    // SUPER_HRM chỉ cấp cho tài khoản không gắn nhân sự (xem `staffLogin`), không lấy từ loại nhân sự.
    if (normalized === UserType.SUPER_HRM)
      throw new ForbiddenException('Loại người dùng chưa được cấu hình');
    if (normalized === UserType.HRM && !roles.includes(HR_SCHEDULER_ROLE.code))
      throw new ForbiddenException(
        'Tài khoản nhân sự HRM chưa được cấp vai trò phân lịch',
      );
    if (
      normalized &&
      Object.values(UserType).includes(normalized as UserType)
    ) {
      return normalized as UserType;
    }
    throw new ForbiddenException('Loại người dùng chưa được cấu hình');
  }
}
