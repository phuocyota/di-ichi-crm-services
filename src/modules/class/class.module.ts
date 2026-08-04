import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { ClassController } from './class.controller';
import { ClassEntity } from './class.entity';
import { ClassService } from './class.service';

@Module({
  imports: [TypeOrmModule.forFeature([ClassEntity]), CrmModule],
  controllers: [ClassController],
  providers: [ClassService],
  exports: [ClassService],
})
export class ClassModule {}
