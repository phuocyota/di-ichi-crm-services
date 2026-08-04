import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { ClassStaffController } from './class-staff.controller';
import { ClassStaffEntity } from './class-staff.entity';
import { ClassStaffService } from './class-staff.service';

@Module({
  imports: [TypeOrmModule.forFeature([ClassStaffEntity]), CrmModule],
  controllers: [ClassStaffController],
  providers: [ClassStaffService],
  exports: [ClassStaffService],
})
export class ClassStaffModule {}
