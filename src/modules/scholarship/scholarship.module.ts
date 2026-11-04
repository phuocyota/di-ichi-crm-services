import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { ScholarshipController } from './scholarship.controller';
import { ScholarshipEntity } from './scholarship.entity';
import { ScholarshipService } from './scholarship.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ScholarshipEntity]),
    ResourceOperationsModule,
  ],
  controllers: [ScholarshipController],
  providers: [ScholarshipService],
  exports: [ScholarshipService],
})
export class ScholarshipModule {}
