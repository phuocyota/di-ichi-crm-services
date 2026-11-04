import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { StudentStatusHistoryController } from './student-status-history.controller';
import { StudentStatusHistoryEntity } from './student-status-history.entity';
import { StudentStatusHistoryService } from './student-status-history.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([StudentStatusHistoryEntity]),
    ResourceOperationsModule,
  ],
  controllers: [StudentStatusHistoryController],
  providers: [StudentStatusHistoryService],
  exports: [StudentStatusHistoryService],
})
export class StudentStatusHistoryModule {}
