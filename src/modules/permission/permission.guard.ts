import { isAdministrator } from 'src/common/branch-scope/administrator';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import {
  OWN_RECORD_KEY,
  PERMISSION_KEY,
  PORTAL_SCOPED_READ_KEY,
  TEACHER_SELF_READ_KEY,
} from './permission.decorator';
import { CRM_ENTITY_MAP } from 'src/modules/entities';
import { UserType } from 'src/common/enum/user-type.enum';
import { hasRolePermission } from './role-permission.query';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permission = this.reflector.getAllAndOverride<string | string[]>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!permission) return true;

    const request = context.switchToHttp().getRequest<{
      user?: JwtPayload;
      method?: string;
      query?: { staffId?: unknown };
    }>();
    const user = request.user;
    if (isAdministrator(user?.userType)) return true;
    if (!user) throw new ForbiddenException('Bạn không có quyền truy cập');

    // Giáo viên/học viên đọc danh sách theo phạm vi lớp: CrmService.findAll bắt buộc áp scopeRead hoặc từ chối.
    if (
      (user.userType === UserType.TEACHER ||
        user.userType === UserType.STUDENT) &&
      request.method === 'GET' &&
      this.reflector.getAllAndOverride<boolean>(PORTAL_SCOPED_READ_KEY, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const teacherSelfRead = this.reflector.getAllAndOverride<boolean>(
      TEACHER_SELF_READ_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (
      teacherSelfRead &&
      permission === 'classStaff.read' &&
      request.method === 'GET' &&
      user.userType === UserType.TEACHER
    ) {
      const account = await this.dataSource
        .getRepository(CRM_ENTITY_MAP.userAccount)
        .findOneBy({ id: user.userId });
      if (
        !account?.staffId ||
        typeof request.query?.staffId !== 'string' ||
        request.query.staffId.toLowerCase() !== account.staffId.toLowerCase()
      )
        throw new ForbiddenException(
          'Chỉ được xem phân công lớp của chính mình',
        );
      return true;
    }

    let match = false;
    for (const code of Array.isArray(permission) ? permission : [permission]) {
      match = await hasRolePermission(this.dataSource, user.userId, code);
      if (match) break;
    }

    if (match) return true;

    // Người tạo mặc định được sửa/xóa bản ghi của mình; service kiểm tra người tạo (assertCanMutateRecord).
    if (
      user.userType !== UserType.STUDENT &&
      ['PATCH', 'PUT', 'DELETE'].includes(request.method ?? '') &&
      this.reflector.getAllAndOverride<boolean>(OWN_RECORD_KEY, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;

    throw new ForbiddenException('Bạn không có quyền truy cập');
  }
}
