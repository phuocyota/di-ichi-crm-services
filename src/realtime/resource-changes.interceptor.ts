import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { mergeMap, Observable } from 'rxjs';
import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
import { CRM_RESOURCES } from 'src/modules/resource-definitions';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { RESOURCE_CHANGES_CHANNEL } from './realtime-events.service';
const resources = new Set([
  ...CRM_RESOURCES.map((r) => r.route),
  'portal',
  'workspace',
  'system-settings',
  'lesson-library',
  'work-shifts',
  'potential-candidates',
  'appointments',
  'shift-reports',
]);

@Injectable()
export class ResourceChangesInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ResourceChangesInterceptor.name);
  constructor(private readonly transactions: BranchTransactionService) {}
  intercept(
    context: ExecutionContext,
    next: CallHandler<unknown>,
  ): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context
      .switchToHttp()
      .getRequest<{ method: string; path: string; user?: JwtPayload }>();
    const resource = request.path.split('/').filter(Boolean)[0];
    // High-frequency answers/visits have their own targeted progress channel;
    // uploading a file is followed by the actual publish/submission mutation.
    if (
      /^\/portal\/(class-lesson-plans\/[^/]+\/answers|elearning\/[^/]+\/visit|files)(\/|$)/.test(
        request.path,
      )
    )
      return next.handle();
    if (
      // SUPER_HRM không có chi nhánh trong JWT: dùng chi nhánh đích của transaction.
      !(this.transactions.branchId ?? request.user?.branchId) ||
      !['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method) ||
      !resources.has(resource)
    )
      return next.handle();
    return next.handle().pipe(
      mergeMap(async (value) => {
        // CRUD phải rollback cùng NOTIFY nếu lỗi; workflow/SUPER_ADMIN đã commit
        // nên notification là best-effort, không đổi response của mutation.
        const transactional = this.transactions.hasActiveTransaction;
        const userOnly = /\/notifications\/.*read/.test(request.path);
        try {
          await this.transactions.notify(
            RESOURCE_CHANGES_CHANNEL,
            JSON.stringify({
              resource,
              // Request liên chi nhánh (super_hrm) báo cho chi nhánh đích.
              branchId: this.transactions.branchId ?? request.user!.branchId,
              ...(userOnly ? { userId: request.user!.userId } : {}),
            }),
          );
        } catch (error) {
          if (transactional) throw error;
          this.logger.warn(
            `Không gửi được resource notification sau commit: ${resource}`,
          );
        }
        return value;
      }),
    );
  }
}
