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
  PERMISSION_KEY,
  PORTAL_SCOPED_READ_KEY,
  TEACHER_SELF_READ_KEY,
} from './permission.decorator';
import { CRM_ENTITY_MAP } from 'src/modules/entities';
import { UserType } from 'src/common/enum/user-type.enum';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permission = this.reflector.getAllAndOverride<string>(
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

    const match = await this.dataSource
      .getRepository(CRM_ENTITY_MAP.userRole)
      .createQueryBuilder('userRole')
      .innerJoin(
        CRM_ENTITY_MAP.rolePermission,
        'rolePermission',
        'rolePermission.roleId = userRole.roleId',
      )
      .innerJoin(
        CRM_ENTITY_MAP.permission,
        'permission',
        'permission.id = rolePermission.permissionId',
      )
      .where('userRole.userId = :userId', { userId: user.userId })
      .andWhere('permission.code = :permission', { permission })
      .getExists();

    if (!match) throw new ForbiddenException('Bạn không có quyền truy cập');
    return true;
  }
}
