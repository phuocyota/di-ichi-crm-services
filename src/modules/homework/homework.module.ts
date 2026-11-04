import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { HomeworkController } from './homework.controller';
import { HomeworkEntity } from './homework.entity';
import { HomeworkService } from './homework.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([HomeworkEntity]),
    ResourceOperationsModule,
  ],
  controllers: [HomeworkController],
  providers: [HomeworkService],
  exports: [HomeworkService],
})
export class HomeworkModule {}
