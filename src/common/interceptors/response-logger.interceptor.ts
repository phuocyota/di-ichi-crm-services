import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Response } from 'express';
import { Observable, tap } from 'rxjs';
import { sanitizeData } from '../utils/sanitize-data.util';

@Injectable()
export class ResponseLoggerInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ResponseLoggerInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const response = context.switchToHttp().getResponse<Response>();
    const startedAt = Date.now();

    return next.handle().pipe(
      tap((data: unknown) => {
        this.logger.log(
          JSON.stringify({
            direction: 'response',
            statusCode: response.statusCode,
            duration: `${Date.now() - startedAt}ms`,
            response: sanitizeData(data),
          }),
        );
      }),
    );
  }
}
