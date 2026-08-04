import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { MessageJobController } from './message-job.controller';
import { MessageJobEntity } from './message-job.entity';
import { MessageJobService } from './message-job.service';

@Module({
  imports: [TypeOrmModule.forFeature([MessageJobEntity]), CrmModule],
  controllers: [MessageJobController],
  providers: [MessageJobService],
  exports: [MessageJobService],
})
export class MessageJobModule {}
