import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { ClassStaffController } from './class-staff.controller';
import { ClassStaffEntity } from './class-staff.entity';
import { ClassStaffService } from './class-staff.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ClassStaffEntity]),
    ResourceOperationsModule,
  ],
  controllers: [ClassStaffController],
  providers: [ClassStaffService],
  exports: [ClassStaffService],
})
export class ClassStaffModule {}
