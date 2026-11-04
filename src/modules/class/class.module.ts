import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { ClassController } from './class.controller';
import { ClassEntity } from './class.entity';
import { ClassService } from './class.service';

@Module({
  imports: [TypeOrmModule.forFeature([ClassEntity]), ResourceOperationsModule],
  controllers: [ClassController],
  providers: [ClassService],
  exports: [ClassService],
})
export class ClassModule {}
