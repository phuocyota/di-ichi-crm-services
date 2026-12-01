import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LiveClassroomModule } from '../live-classroom/live-classroom.module';
import { LiveKitRecordingEntity } from '../livekit/livekit-recording.entity';
import { LiveKitModule } from '../livekit/livekit.module';
import {
  ClassroomRecordingController,
  ClassroomRecordingPlaybackController,
} from './classroom-recording.controller';
import { ClassroomRecordingService } from './classroom-recording.service';

@Module({
  imports: [
    LiveKitModule,
    LiveClassroomModule,
    TypeOrmModule.forFeature([LiveKitRecordingEntity]),
  ],
  controllers: [
    ClassroomRecordingController,
    ClassroomRecordingPlaybackController,
  ],
  providers: [ClassroomRecordingService],
})
export class ClassroomRecordingModule {}
