import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { StudentController } from './student.controller';
import { StudentEntity } from './student.entity';
import { StudentOperationsService } from './student-operations.service';
import { StudentProfileService } from './student-profile.service';
import { StudentService } from './student.service';
import { StudentImportModule } from '../student-import/student-import.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([StudentEntity]),
    ResourceOperationsModule,
    StudentImportModule,
  ],
  controllers: [StudentController],
  providers: [StudentService, StudentOperationsService, StudentProfileService],
  exports: [StudentService],
})
export class StudentModule {}
