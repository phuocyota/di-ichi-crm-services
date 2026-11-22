import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { IS_PUBLIC_KEY } from '../decorator/public.decorator';
import { JwtPayload } from '../interface/jwt-payload.interface';
import { ERROR_MESSAGES } from '../constant/error-messages.constant';
import { Request } from 'express';
import { DataSource } from 'typeorm';
import { UserAccountEntity } from 'src/modules/user-account/user-account.entity';
import { UserStatus } from 'src/modules/user-account/user-account.enum';
import { UserType } from '../enum/user-type.enum';
import { StaffEntity } from 'src/modules/staff/staff.entity';
import { BranchEntity } from 'src/modules/branch/branch.entity';
import { UserRoleEntity } from 'src/modules/user-role/user-role.entity';
import { StudentEntity } from 'src/modules/student/student.entity';
import { StudentStatus } from '../enum/student-status.enum';
import { hasGlobalRole } from 'src/modules/permission/role-permission.query';
import { SUPER_HRM_ROLE } from 'src/modules/work-shifts/work-shift.permissions';

type AuthenticatedRequest = Request & { user?: JwtPayload };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check if route is marked as public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException(
        ERROR_MESSAGES.MISSING_AUTHORIZATION_HEADER,
      );
    }

    const token = authHeader.replace('Bearer ', '');
    request.user = await this.authenticateToken(token);
    return true;
  }

  async authenticateToken(token: string): Promise<JwtPayload> {
    let decoded: JwtPayload;
    try {
      const secret = process.env.JWT_SECRET;
      if (!secret) throw new UnauthorizedException();
      decoded = jwt.verify(token, secret) as JwtPayload;

      // Validate required fields
      if (!decoded.userId || !decoded.userType) {
        throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN_STRUCTURE);
      }
    } catch {
      throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN);
    }
    const account = await this.dataSource
      .getRepository(UserAccountEntity)
      .findOneBy({ id: decoded.userId });
    const version = decoded.tokenVersion ?? 0;
    if (
      !account ||
      account.status !== UserStatus.ACTIVE ||
      account.lockedAt ||
      !Number.isInteger(version) ||
      version < 0 ||
      version !== Number(account.tokenVersion)
    ) {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hiệu lực');
    }
    if (decoded.userType === UserType.SUPER_HRM) {
      // Tài khoản chỉ có `user`: không gắn nhân sự/học viên/chi nhánh và vẫn giữ vai trò toàn cục super_hrm.
      if (
        account.staffId ||
        account.studentId ||
        decoded.branchId ||
        !(await hasGlobalRole(this.dataSource, account.id, SUPER_HRM_ROLE.code))
      )
        throw new UnauthorizedException(
          'Quyền hoặc chi nhánh tài khoản đã thay đổi. Vui lòng đăng nhập lại.',
        );
      delete decoded.branchId;
    } else if (decoded.userType === UserType.STUDENT) {
      const student = account.studentId
        ? await this.dataSource
            .getRepository(StudentEntity)
            .findOneBy({ id: account.studentId })
        : null;
      const branch = student
        ? await this.dataSource
            .getRepository(BranchEntity)
            .findOneBy({ id: student.branchId })
        : null;
      if (
        !student ||
        student.deletedAt ||
        student.status !== StudentStatus.ACTIVE ||
        !branch ||
        branch.status.toLowerCase() !== 'active' ||
        (decoded.branchId && decoded.branchId !== branch.id)
      )
        throw new UnauthorizedException(
          'Học viên hoặc chi nhánh không còn hoạt động',
        );
      decoded.branchId = branch.id;
    } else {
      const staff = account.staffId
        ? await this.dataSource
            .getRepository(StaffEntity)
            .findOneBy({ id: account.staffId })
        : null;
      const type = staff?.type
        .trim()
        .toUpperCase()
        .replace(/[\s-]+/g, '_');
      const branch = staff
        ? await this.dataSource
            .getRepository(BranchEntity)
            .findOneBy({ id: staff.branchId })
        : null;
      if (
        !staff ||
        staff.deletedAt ||
        staff.status.toLowerCase() !== 'active' ||
        !branch ||
        branch.status.toLowerCase() !== 'active' ||
        type !== decoded.userType ||
        (decoded.branchId && decoded.branchId !== branch.id)
      )
        throw new UnauthorizedException(
          'Quyền hoặc chi nhánh tài khoản đã thay đổi. Vui lòng đăng nhập lại.',
        );
      if (decoded.userType === UserType.SUPER_ADMIN) {
        const roles = await this.dataSource
          .getRepository(UserRoleEntity)
          .find({ where: { userId: account.id }, relations: { role: true } });
        if (!roles.some((r) => r.role.code === 'super_admin'))
          throw new UnauthorizedException(
            'Tài khoản không có quyền quản trị toàn hệ thống',
          );
      }
      decoded.branchId = branch.id;
    }
    return decoded;
  }
}
