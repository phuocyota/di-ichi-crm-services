import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { mergeMap, Observable } from 'rxjs';
import { DataSource } from 'typeorm';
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
]);

@Injectable()
export class ResourceChangesInterceptor implements NestInterceptor {
  constructor(private readonly db: DataSource) {}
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
      !request.user?.branchId ||
      !['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method) ||
      !resources.has(resource)
    )
      return next.handle();
    return next.handle().pipe(
      mergeMap(async (value) => {
        // This interceptor runs INSIDE BranchScopeInterceptor. NOTIFY belongs to
        // the write transaction and PostgreSQL delivers it only after root COMMIT.
        const userOnly = /\/notifications\/.*read/.test(request.path);
        await this.db.query('SELECT pg_notify($1, $2)', [
          RESOURCE_CHANGES_CHANNEL,
          JSON.stringify({
            resource,
            branchId: request.user!.branchId,
            ...(userOnly ? { userId: request.user!.userId } : {}),
          }),
        ]);
        return value;
      }),
    );
  }
}
