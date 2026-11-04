import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { DepartmentController } from './department.controller';
import { DepartmentEntity } from './department.entity';
import { DepartmentService } from './department.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([DepartmentEntity]),
    ResourceOperationsModule,
  ],
  controllers: [DepartmentController],
  providers: [DepartmentService],
  exports: [DepartmentService],
})
export class DepartmentModule {}
