import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes, randomUUID } from 'crypto';
import { compare, hash } from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { DataSource, Repository } from 'typeorm';
import { ERROR_MESSAGES } from 'src/common/constant/error-messages.constant';
import { UserType } from 'src/common/enum/user-type.enum';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { AuthSessionEntity } from '../auth-session/auth-session.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { UserStatus } from '../user-account/user-account.enum';
import { UserRoleEntity } from '../user-role/user-role.entity';
import { LoginDto } from './dto/login.dto';

interface LoginContext {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserAccountEntity)
    private readonly userRepo: Repository<UserAccountEntity>,
    @InjectRepository(UserRoleEntity)
    private readonly userRoleRepo: Repository<UserRoleEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async login(dto: LoginDto, context: LoginContext) {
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

    const userRoles = await this.userRoleRepo.find({
      where: { userId: user.id },
      relations: { role: true },
    });
    const roles = userRoles.map(({ role }) => role.code);
    const userType = this.resolveUserType(roles, user.staff?.type);
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new InternalServerErrorException('JWT_SECRET chưa được cấu hình');
    }

    const sessionId = randomUUID();
    const accessTokenExpiresIn = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
    const refreshTokenDays = this.getRefreshTokenDays();
    const refreshTokenExpiresAt = new Date(
      Date.now() + refreshTokenDays * 24 * 60 * 60 * 1000,
    );
    const payload: JwtPayload = {
      userId: user.id,
      userType,
      deviceId: sessionId,
    };
    const accessToken = jwt.sign(payload, secret, {
      expiresIn: accessTokenExpiresIn as jwt.SignOptions['expiresIn'],
    });
    const refreshToken = randomBytes(48).toString('base64url');
    const refreshTokenHash = await hash(refreshToken, 12);
    const lastLoginAt = new Date();

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(AuthSessionEntity).save({
        id: sessionId,
        userId: user.id,
        refreshTokenHash,
        expiresAt: refreshTokenExpiresAt,
        ipAddress: context.ipAddress || null,
        userAgent: context.userAgent || null,
        createdBy: user.id,
      });
      await manager.getRepository(UserAccountEntity).update(user.id, {
        lastLoginAt,
        updatedBy: user.id,
      });
    });

    return {
      tokenType: 'Bearer',
      accessToken,
      refreshToken,
      accessTokenExpiresIn,
      refreshTokenExpiresAt: refreshTokenExpiresAt.toISOString(),
      user: {
        id: user.id,
        email: user.email,
        staffId: user.staffId ?? null,
        status: user.status,
        userType,
        roles,
      },
    };
  }

  private resolveUserType(roles: string[], staffType?: string): UserType {
    if (roles.includes('super_admin')) return UserType.ADMIN;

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

  private getRefreshTokenDays(): number {
    const value = Number(process.env.JWT_REFRESH_EXPIRES_DAYS ?? 30);
    if (!Number.isInteger(value) || value <= 0) {
      throw new InternalServerErrorException(
        'JWT_REFRESH_EXPIRES_DAYS không hợp lệ',
      );
    }
    return value;
  }
}
