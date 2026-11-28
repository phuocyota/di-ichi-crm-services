import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  ForbiddenException,
} from '@nestjs/common';
import { defer, lastValueFrom, Observable } from 'rxjs';
import { BranchTransactionService } from './branch-transaction.service';
import { Reflector } from '@nestjs/core';
import { UserType } from '../enum/user-type.enum';
import type { JwtPayload } from '../interface/jwt-payload.interface';
import { DataSource } from 'typeorm';
import { isUUID } from 'class-validator';
import {
  hasGlobalRole,
  hasRolePermission,
} from 'src/modules/permission/role-permission.query';
import {
  CROSS_BRANCH_SCOPE,
  type CrossBranchScopeOptions,
} from './cross-branch.decorator';
import { SUPER_HRM_ROLE } from 'src/modules/work-shifts/work-shift.permissions';

@Injectable()
export class BranchScopeInterceptor implements NestInterceptor {
  private readonly reflector = new Reflector();
  constructor(
    private readonly transactions: BranchTransactionService,
    private readonly db: DataSource,
  ) {}
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context
      .switchToHttp()
      .getRequest<{ user?: JwtPayload; params?: Record<string, string> }>();
    const { user } = request;
    if (!user || user.userType === UserType.SUPER_ADMIN) return next.handle();
    if (user.userType === UserType.SUPER_HRM)
      return this.superHrm(context, request, next);
    if (!user.branchId)
      throw new ForbiddenException('Tài khoản chưa được gắn chi nhánh');
    if (user.userType === UserType.HRM)
      return this.branchHrm(context, request, next);
    // Chỉ Start/Join mới cần nhiều transaction độc lập; đường legacy giữ nguyên.
    if (this.reflector.get<boolean>('onlineWorkflow', context.getHandler())) {
      return defer(() =>
        this.transactions.workflow(user.branchId!, () =>
          lastValueFrom(next.handle()),
        ),
      );
    }
    const options = this.reflector.getAllAndOverride<
      CrossBranchScopeOptions | undefined
    >(CROSS_BRANCH_SCOPE, [context.getHandler(), context.getClass()]);
    if (!options)
      return defer(() =>
        this.transactions.run(user.branchId!, () =>
          lastValueFrom(next.handle()),
        ),
      );
    const handle = (): Promise<unknown> => lastValueFrom(next.handle());
    return defer(async () => {
      // Tra vai trò trước khi mở transaction: dưới RLS chi nhánh không thấy vai trò toàn cục.
      const granted = await hasGlobalRole(this.db, user.userId, options.role);
      const permission = options.permission;
      const permissionGranted = permission
        ? await hasRolePermission(this.db, user.userId, permission)
        : false;
      if (permission && !granted && !permissionGranted)
        throw new ForbiddenException(
          'Bạn không có quyền thực hiện thao tác này.',
        );
      if ((granted || permissionGranted) && !options.param) return handle();
      const target = options.param
        ? request.params?.[options.param]
        : undefined;
      const branchId =
        (granted || permissionGranted) && target && isUUID(target)
          ? target
          : user.branchId!;
      const grants = new Set<string>();
      if (granted) grants.add(options.role);
      if (permissionGranted && permission) grants.add(permission);
      return this.transactions.run(branchId, handle, grants);
    });
  }

  /**
   * Nhân sự HRM của một chi nhánh: chỉ chạy handler phân lịch (khai báo `CrossBranchScope` của super_hrm)
   * và luôn trong phạm vi RLS của chi nhánh tài khoản. Không bao giờ mở chi nhánh khác, kể cả khi có
   * quyền `options.permission` (đường tạo nhân viên liên chi nhánh của người khác vẫn giữ nguyên).
   */
  private branchHrm(
    context: ExecutionContext,
    request: { user?: JwtPayload; params?: Record<string, string> },
    next: CallHandler,
  ): Observable<unknown> {
    const user = request.user!;
    const options = this.reflector.getAllAndOverride<
      CrossBranchScopeOptions | undefined
    >(CROSS_BRANCH_SCOPE, [context.getHandler(), context.getClass()]);
    if (
      options?.role !== SUPER_HRM_ROLE.code ||
      this.reflector.get<boolean>('onlineWorkflow', context.getHandler())
    )
      throw new ForbiddenException(
        'Tài khoản nhân sự HRM chỉ dùng được ứng dụng HRM',
      );
    const target = request.params?.[options.param ?? 'branchId'];
    if (target !== undefined && target !== user.branchId)
      throw new ForbiddenException(
        'Tài khoản nhân sự HRM chỉ thao tác được chi nhánh của mình',
      );
    const handle = (): Promise<unknown> => lastValueFrom(next.handle());
    return defer(async () => {
      const grants = new Set<string>();
      const permission = options.permission;
      if (permission) {
        if (!(await hasRolePermission(this.db, user.userId, permission)))
          throw new ForbiddenException(
            'Bạn không có quyền thực hiện thao tác này.',
          );
        grants.add(permission);
      }
      return this.transactions.run(user.branchId!, handle, grants);
    });
  }

  /**
   * Tài khoản SUPER_HRM không có chi nhánh: chỉ chạy handler khai báo `CrossBranchScope` của super_hrm.
   * Có route param: chạy trong phạm vi RLS của chi nhánh đích; không param: handler đọc danh mục toàn hệ thống.
   * Mọi route khác bị chặn để request không chi nhánh không bao giờ chạy ngoài RLS.
   */
  private superHrm(
    context: ExecutionContext,
    request: { user?: JwtPayload; params?: Record<string, string> },
    next: CallHandler,
  ): Observable<unknown> {
    const options = this.reflector.getAllAndOverride<
      CrossBranchScopeOptions | undefined
    >(CROSS_BRANCH_SCOPE, [context.getHandler(), context.getClass()]);
    if (
      options?.role !== SUPER_HRM_ROLE.code ||
      this.reflector.get<boolean>('onlineWorkflow', context.getHandler())
    )
      throw new ForbiddenException(
        'Tài khoản chỉ được dùng cho phân lịch ca làm trên HRM',
      );
    const target = options.param ? request.params?.[options.param] : undefined;
    if (options.param && !(target && isUUID(target)))
      throw new ForbiddenException('Chi nhánh không hợp lệ');
    const handle = (): Promise<unknown> => lastValueFrom(next.handle());
    return defer(async () => {
      // Tra vai trò trước khi mở transaction: dưới RLS chi nhánh không thấy vai trò toàn cục.
      if (!(await hasGlobalRole(this.db, request.user!.userId, options.role)))
        throw new ForbiddenException(
          'Tài khoản không có quyền phân lịch toàn hệ thống',
        );
      if (!target) return handle();
      return this.transactions.run(target, handle, new Set([options.role]));
    });
  }
}
