import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { StudentGuardianController } from './student-guardian.controller';
import { StudentGuardianEntity } from './student-guardian.entity';
import { StudentGuardianService } from './student-guardian.service';

@Module({
  imports: [TypeOrmModule.forFeature([StudentGuardianEntity]), CrmModule],
  controllers: [StudentGuardianController],
  providers: [StudentGuardianService],
  exports: [StudentGuardianService],
})
export class StudentGuardianModule {}
