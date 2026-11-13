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

@Injectable()
export class BranchScopeInterceptor implements NestInterceptor {
  constructor(private readonly transactions: BranchTransactionService) {}
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const { user } = context.switchToHttp().getRequest<{ user?: JwtPayload }>();
    if (!user || user.userType === UserType.SUPER_ADMIN) return next.handle();
    if (!user.branchId)
      throw new ForbiddenException('Tài khoản chưa được gắn chi nhánh');
    // Chỉ Start/Join mới cần nhiều transaction độc lập; đường legacy giữ nguyên.
    if (new Reflector().get<boolean>('onlineWorkflow', context.getHandler())) {
      return defer(() =>
        this.transactions.workflow(user.branchId!, () =>
          lastValueFrom(next.handle()),
        ),
      );
    }
    return defer(() =>
      this.transactions.run(user.branchId!, () => lastValueFrom(next.handle())),
    );
  }
}
