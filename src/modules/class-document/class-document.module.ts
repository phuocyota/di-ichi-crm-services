import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { ClassDocumentController } from './class-document.controller';
import { ClassDocumentEntity } from './class-document.entity';
import { ClassDocumentService } from './class-document.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ClassDocumentEntity]),
    ResourceOperationsModule,
  ],
  controllers: [ClassDocumentController],
  providers: [ClassDocumentService],
  exports: [ClassDocumentService],
})
export class ClassDocumentModule {}
