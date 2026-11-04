import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { DocumentEntity } from './document.entity';
import {
  CreateDocumentDto,
  UpdateDocumentDto,
} from './dto/create-document.dto';
import { GetDocumentDto } from './dto/get-document.dto';

@Injectable()
export class DocumentService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateDocumentDto, UpdateDocumentDto, GetDocumentDto>
> {
  constructor(
    @InjectRepository(DocumentEntity)
    readonly documentRepo: Repository<DocumentEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'document', engine: crmService });
  }
}
