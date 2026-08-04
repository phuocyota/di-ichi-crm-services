import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { FileObjectController } from './file-object.controller';
import { FileObjectEntity } from './file-object.entity';
import { FileObjectService } from './file-object.service';

@Module({
  imports: [TypeOrmModule.forFeature([FileObjectEntity]), CrmModule],
  controllers: [FileObjectController],
  providers: [FileObjectService],
  exports: [FileObjectService],
})
export class FileObjectModule {}
