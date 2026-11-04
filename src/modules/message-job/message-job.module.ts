import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { MessageJobController } from './message-job.controller';
import { MessageJobEntity } from './message-job.entity';
import { MessageJobService } from './message-job.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([MessageJobEntity]),
    ResourceOperationsModule,
  ],
  controllers: [MessageJobController],
  providers: [MessageJobService],
  exports: [MessageJobService],
})
export class MessageJobModule {}
