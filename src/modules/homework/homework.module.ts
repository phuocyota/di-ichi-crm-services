import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { HomeworkController } from './homework.controller';
import { HomeworkEntity } from './homework.entity';
import { HomeworkService } from './homework.service';

@Module({
  imports: [TypeOrmModule.forFeature([HomeworkEntity]), CrmModule],
  controllers: [HomeworkController],
  providers: [HomeworkService],
  exports: [HomeworkService],
})
export class HomeworkModule {}
