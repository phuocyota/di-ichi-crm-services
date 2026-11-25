import { Module } from '@nestjs/common';
import { AcademicDirectoryController } from './academic-directory.controller';
import { AcademicDirectoryService } from './academic-directory.service';

@Module({
  controllers: [AcademicDirectoryController],
  providers: [AcademicDirectoryService],
})
export class AcademicDirectoryModule {}
