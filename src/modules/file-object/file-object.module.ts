import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { FileObjectController } from './file-object.controller';
import { FileObjectEntity } from './file-object.entity';
import { FileObjectService } from './file-object.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([FileObjectEntity]),
    ResourceOperationsModule,
  ],
  controllers: [FileObjectController],
  providers: [FileObjectService],
  exports: [FileObjectService],
})
export class FileObjectModule {}
