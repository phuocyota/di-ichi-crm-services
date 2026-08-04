import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { DocumentEntity } from './document.entity';
import {
  CreateDocumentDto,
  UpdateDocumentDto,
} from './dto/create-document.dto';
import { GetDocumentDto } from './dto/get-document.dto';

@Injectable()
export class DocumentService {
  constructor(
    @InjectRepository(DocumentEntity)
    readonly documentRepo: Repository<DocumentEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateDocumentDto, user: JwtPayload) {
    return this.crmService.create('document', { ...dto }, user);
  }

  findAll(query: GetDocumentDto) {
    return this.crmService.findAll('document', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('document', id);
  }

  update(id: string, dto: UpdateDocumentDto, user: JwtPayload) {
    return this.crmService.update('document', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('document', id);
  }
}
