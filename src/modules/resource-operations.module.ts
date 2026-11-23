import { LiveClassroomModule } from './live-classroom/live-classroom.module';
import { HomeworkLessonPolicy } from './homework/homework-lesson.policy';
import { PortalReferenceModule } from './portal/portal-reference.subscriber';
import { Module } from '@nestjs/common';
import { CrmModule } from 'src/crm/crm.module';
import { CrmService } from 'src/crm/crm.service';
import { AuditLogCleanup } from './audit-log/resource-cleanup';
import { AuthSessionResourcePolicy } from './auth-session/auth-session-resource.policy';
import { ClassOperationsService } from './class/class-operations.service';
import { PortalReadScopePolicies } from './portal/portal-read-scope.policy';
import { CRM_ENTITY_MAP } from './entities';
import { FinanceResourcePolicy } from './finance-transaction/finance-resource.policy';
import { MessageRecipientCleanup } from './message-recipient/resource-cleanup';
import { PermissionSeedService } from './permission/permission-seed.service';
import { ReceiptResourcePolicy } from './receipt/receipt-resource.policy';
import { CRM_RESOURCES } from './resource-definitions';
import { registerResourceValidation } from './resource-validation';
import { ScheduleOperationsService } from './schedule/schedule-operations.service';
import { ScoreResourcePolicy } from './score/score-resource.policy';
import { StaffResourcePolicy } from './staff/staff-resource.policy';
import { StudentResourcePolicy } from './student/student-resource.policy';
import { AccountProvisioningService } from './user-account/account-provisioning.service';
import { UserAccountResourcePolicy } from './user-account/user-account-resource.policy';
const engine = CrmModule.register(CRM_RESOURCES, CRM_ENTITY_MAP);
@Module({
  imports: [engine, PortalReferenceModule, LiveClassroomModule],
  providers: [
    HomeworkLessonPolicy,
    AccountProvisioningService,
    ScheduleOperationsService,
    ClassOperationsService,
    StudentResourcePolicy,
    StaffResourcePolicy,
    UserAccountResourcePolicy,
    AuthSessionResourcePolicy,
    FinanceResourcePolicy,
    ScoreResourcePolicy,
    ReceiptResourcePolicy,
    PortalReadScopePolicies,
    AuditLogCleanup,
    MessageRecipientCleanup,
    PermissionSeedService,
    {
      provide: 'RESOURCE_VALIDATION',
      inject: [CrmService],
      useFactory: (crm: CrmService) => {
        registerResourceValidation(crm);
        return true;
      },
    },
  ],
  exports: [
    CrmModule,
    AccountProvisioningService,
    ClassOperationsService,
    StudentResourcePolicy,
    ScheduleOperationsService,
  ],
})
export class ResourceOperationsModule {}
