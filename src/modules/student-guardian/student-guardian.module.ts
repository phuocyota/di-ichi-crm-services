import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { StudentGuardianController } from './student-guardian.controller';
import { StudentGuardianEntity } from './student-guardian.entity';
import { StudentGuardianService } from './student-guardian.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([StudentGuardianEntity]),
    ResourceOperationsModule,
  ],
  controllers: [StudentGuardianController],
  providers: [StudentGuardianService],
  exports: [StudentGuardianService],
})
export class StudentGuardianModule {}
