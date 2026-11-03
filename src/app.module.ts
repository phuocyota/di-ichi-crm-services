import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { BranchScopeModule } from './common/branch-scope/branch-scope.module';
import { RealtimeModule } from './realtime/realtime.module';
import { ResourceChangesInterceptor } from './realtime/resource-changes.interceptor';
import { BranchScopeInterceptor } from './common/branch-scope/branch-scope.interceptor';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AllExceptionsFilter } from './common/filter/all-exceptions.filter';
import { AuthGuard } from './common/guard/auth.guard';
import { RequestLoggerMiddleware } from './common/middleware/request-logger-middleware';
import { CrmModule } from './crm/crm.module';
import { PermissionGuard } from './crm/permission.guard';
import { dataSourceOptions } from './database/data-source';
import { CRM_MODULES } from './modules/modules';
import { AuthModule } from './modules/auth/auth.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { PotentialCandidateModule } from './modules/potential-candidate/potential-candidate.module';
import { ZoomTokenModule } from './modules/zoom-token/zoom-token.module';
import { LiveClassroomModule } from './modules/live-classroom/live-classroom.module';
import { StudentImportModule } from './modules/student-import/student-import.module';
import { PortalModule } from './modules/portal/portal.module';
import { SystemSettingsModule } from './modules/system-settings/system-settings.module';
import { WorkspaceModule } from './modules/workspace/workspace.module';
import { LessonLibraryModule } from './modules/lesson-library/lesson-library.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot(dataSourceOptions),
    BranchScopeModule,
    RealtimeModule,
    CrmModule,
    AuthModule,
    DashboardModule,
    PotentialCandidateModule,
    ZoomTokenModule,
    LiveClassroomModule,
    StudentImportModule,
    PortalModule,
    SystemSettingsModule,
    WorkspaceModule,
    LessonLibraryModule,
    ...CRM_MODULES,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_INTERCEPTOR, useClass: BranchScopeInterceptor },
    { provide: APP_INTERCEPTOR, useClass: ResourceChangesInterceptor },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('*');
  }
}
