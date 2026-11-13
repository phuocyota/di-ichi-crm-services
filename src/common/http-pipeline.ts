import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AllExceptionsFilter } from './filter/all-exceptions.filter';
import { AuthGuard } from './guard/auth.guard';
import { PermissionGuard } from '../modules/permission/permission.guard';
import { BranchScopeInterceptor } from './branch-scope/branch-scope.interceptor';
import { ResourceChangesInterceptor } from '../realtime/resource-changes.interceptor';
import { ResponseLoggerInterceptor } from './interceptors/response-logger.interceptor';
import { SuccessResponseInterceptor } from './interceptors/success-response.interceptor';

/** Thứ tự dùng chung cho AppModule và HTTP integration, không mở kết nối DB. */
export const HTTP_GLOBAL_PROVIDERS = [
  { provide: APP_INTERCEPTOR, useClass: BranchScopeInterceptor },
  { provide: APP_INTERCEPTOR, useClass: ResourceChangesInterceptor },
  { provide: APP_GUARD, useClass: AuthGuard },
  { provide: APP_GUARD, useClass: PermissionGuard },
  { provide: APP_FILTER, useClass: AllExceptionsFilter },
];
export function configureHttpResponseInterceptors(app: INestApplication) {
  app.useGlobalInterceptors(
    new ResponseLoggerInterceptor(),
    new SuccessResponseInterceptor(),
  );
}

/** Chạy sau createNestApplication; providers phải đăng ký qua HTTP_GLOBAL_PROVIDERS. */
export function configureHttpApplication(app: INestApplication) {
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  configureHttpResponseInterceptors(app);
}
