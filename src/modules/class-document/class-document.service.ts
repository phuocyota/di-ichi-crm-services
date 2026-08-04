import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ClassDocumentEntity } from './class-document.entity';
import {
  CreateClassDocumentDto,
  UpdateClassDocumentDto,
} from './dto/create-class-document.dto';
import { GetClassDocumentDto } from './dto/get-class-document.dto';

@Injectable()
export class ClassDocumentService {
  constructor(
    @InjectRepository(ClassDocumentEntity)
    readonly classDocumentRepo: Repository<ClassDocumentEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateClassDocumentDto, user: JwtPayload) {
    return this.crmService.create('classDocument', { ...dto }, user);
  }

  findAll(query: GetClassDocumentDto) {
    return this.crmService.findAll('classDocument', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('classDocument', id);
  }

  update(id: string, dto: UpdateClassDocumentDto, user: JwtPayload) {
    return this.crmService.update('classDocument', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('classDocument', id);
  }
}
