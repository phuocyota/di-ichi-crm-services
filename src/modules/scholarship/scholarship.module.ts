import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { ScholarshipController } from './scholarship.controller';
import { ScholarshipEntity } from './scholarship.entity';
import { ScholarshipService } from './scholarship.service';

@Module({
  imports: [TypeOrmModule.forFeature([ScholarshipEntity]), CrmModule],
  controllers: [ScholarshipController],
  providers: [ScholarshipService],
  exports: [ScholarshipService],
})
export class ScholarshipModule {}
