import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { ClassDocumentEntity } from './class-document.entity';
import {
  CreateClassDocumentDto,
  UpdateClassDocumentDto,
} from './dto/create-class-document.dto';
import { GetClassDocumentDto } from './dto/get-class-document.dto';

@Injectable()
export class ClassDocumentService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateClassDocumentDto,
    UpdateClassDocumentDto,
    GetClassDocumentDto
  >
> {
  constructor(
    @InjectRepository(ClassDocumentEntity)
    readonly classDocumentRepo: Repository<ClassDocumentEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'classDocument', engine: crmService });
  }
}
