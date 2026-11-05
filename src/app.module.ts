import { WorkShiftsModule } from './modules/work-shifts/work-shifts.module';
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
import { ResourceOperationsModule } from './modules/resource-operations.module';
import { PermissionGuard } from './modules/permission/permission.guard';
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
import { ShiftReportModule } from './modules/shift-report/shift-report.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot(dataSourceOptions),
    BranchScopeModule,
    RealtimeModule,
    ResourceOperationsModule,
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
    ShiftReportModule,
    WorkShiftsModule,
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
