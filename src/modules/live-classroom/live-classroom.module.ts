import { OnlineClassroomSettingsService } from './online-classroom-settings.service';
import { RealtimeModule } from 'src/realtime/realtime.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClassStaffEntity } from '../class-staff/class-staff.entity';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { LiveKitModule } from '../livekit/livekit.module';
import { ClassroomParticipantPermissionEntity } from './classroom-participant-permission.entity';
import { LiveClassroomController } from './live-classroom.controller';
import { LiveClassroomGateway } from './live-classroom.gateway';
import { LiveClassroomService } from './live-classroom.service';

@Module({
  imports: [
    RealtimeModule,
    LiveKitModule,
    TypeOrmModule.forFeature([
      ScheduleEntity,
      UserAccountEntity,
      EnrollmentEntity,
      ClassStaffEntity,
      ClassroomParticipantPermissionEntity,
    ]),
  ],
  exports: [LiveClassroomService],
  controllers: [LiveClassroomController],
  providers: [
    LiveClassroomService,
    LiveClassroomGateway,
    OnlineClassroomSettingsService,
  ],
})
export class LiveClassroomModule {}
