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
import { PERMISSION_KEY } from './permission.decorator';
import { CRM_ENTITY_MAP } from 'src/modules/entities';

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

    const request = context.switchToHttp().getRequest<{ user?: JwtPayload }>();
    const user = request.user;
    if (isAdministrator(user?.userType)) return true;
    if (!user) throw new ForbiddenException('Bạn không có quyền truy cập');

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
