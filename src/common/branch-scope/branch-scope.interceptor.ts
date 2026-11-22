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
import { hasGlobalRole } from 'src/modules/permission/role-permission.query';
import {
  CROSS_BRANCH_SCOPE,
  type CrossBranchScopeOptions,
} from './cross-branch.decorator';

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
    if (!user.branchId)
      throw new ForbiddenException('Tài khoản chưa được gắn chi nhánh');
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
      if (granted && !options.param) return handle();
      const target = options.param
        ? request.params?.[options.param]
        : undefined;
      const branchId =
        granted && target && isUUID(target) ? target : user.branchId!;
      return this.transactions.run(
        branchId,
        handle,
        granted ? new Set([options.role]) : undefined,
      );
    });
  }
}
