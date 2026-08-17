import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CandidateAppointmentController } from './candidate-appointment.controller';
import { CandidateAppointmentEntity } from './candidate-appointment.entity';
import { CandidateAppointmentService } from './candidate-appointment.service';

@Module({
  imports: [TypeOrmModule.forFeature([CandidateAppointmentEntity])],
  controllers: [CandidateAppointmentController],
  providers: [CandidateAppointmentService],
  exports: [CandidateAppointmentService],
})
export class CandidateAppointmentModule {}
