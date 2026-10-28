import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { StudentController } from './student.controller';
import { StudentEntity } from './student.entity';
import { StudentService } from './student.service';
import { StudentImportModule } from '../student-import/student-import.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([StudentEntity]),
    CrmModule,
    StudentImportModule,
  ],
  controllers: [StudentController],
  providers: [StudentService],
  exports: [StudentService],
})
export class StudentModule {}
