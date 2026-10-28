import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { compare } from 'bcryptjs';
import { randomUUID } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { Repository } from 'typeorm';
import { ERROR_MESSAGES } from 'src/common/constant/error-messages.constant';
import { UserType } from 'src/common/enum/user-type.enum';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { UserStatus } from '../user-account/user-account.enum';
import { UserRoleEntity } from '../user-role/user-role.entity';
import { LoginDto } from './dto/login.dto';
import { BranchEntity } from '../branch/branch.entity';
import { StudentStatus } from 'src/common/enum/student-status.enum';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserAccountEntity)
    private readonly userRepo: Repository<UserAccountEntity>,
    @InjectRepository(UserRoleEntity)
    private readonly userRoleRepo: Repository<UserRoleEntity>,
  ) {}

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
    if (user.student && user.student.status !== StudentStatus.ACTIVE) {
      throw new ForbiddenException('Học sinh chưa được kích hoạt');
    }
    const userType = this.resolveUserType(
      roles,
      user.staff?.type,
      Boolean(user.student),
    );
    return this.createLoginResponse(user.id, userType, user.staff?.branchId);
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
    if (user.student.status !== StudentStatus.ACTIVE) {
      throw new ForbiddenException('Học sinh chưa được kích hoạt');
    }

    return {
      ...(await this.createLoginResponse(user.id, UserType.STUDENT, null)),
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

    const userType = this.resolveUserType([], staff.type);
    const loginResponse = await this.createLoginResponse(
      user.id,
      userType,
      staff.branchId,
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
    };
    const accessToken = jwt.sign(payload, secret, {
      expiresIn: accessTokenExpiresIn as jwt.SignOptions['expiresIn'],
    });

    await this.userRepo.update(userId, {
      lastLoginAt: new Date(),
      updatedBy: userId,
    });

    return { accessToken, userId, userType, deviceId };
  }

  private resolveUserType(
    roles: string[],
    staffType?: string,
    isStudent = false,
  ): UserType {
    if (roles.includes('super_admin')) return UserType.ADMIN;

    if (isStudent) return UserType.STUDENT;

    const normalized = staffType
      ?.trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_');
    if (
      normalized &&
      Object.values(UserType).includes(normalized as UserType)
    ) {
      return normalized as UserType;
    }
    throw new ForbiddenException('Loại người dùng chưa được cấu hình');
  }
}
