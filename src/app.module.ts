import { HTTP_GLOBAL_PROVIDERS } from './common/http-pipeline';
import { WorkShiftsModule } from './modules/work-shifts/work-shifts.module';
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BranchScopeModule } from './common/branch-scope/branch-scope.module';
import { RealtimeModule } from './realtime/realtime.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { RequestLoggerMiddleware } from './common/middleware/request-logger-middleware';
import { ResourceOperationsModule } from './modules/resource-operations.module';
import { dataSourceOptions } from './database/data-source';
import { CRM_MODULES } from './modules/modules';
import { AuthModule } from './modules/auth/auth.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { PotentialCandidateModule } from './modules/potential-candidate/potential-candidate.module';
import { AcademicDirectoryModule } from './modules/academic-directory/academic-directory.module';
import { ZoomTokenModule } from './modules/zoom-token/zoom-token.module';
import { LiveClassroomModule } from './modules/live-classroom/live-classroom.module';
import { ClassroomRecordingModule } from './modules/classroom-recording/classroom-recording.module';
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
    AcademicDirectoryModule,
    ZoomTokenModule,
    LiveClassroomModule,
    ClassroomRecordingModule,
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
  providers: [AppService, ...HTTP_GLOBAL_PROVIDERS],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('*');
  }
}
