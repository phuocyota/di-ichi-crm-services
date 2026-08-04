import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { FileObjectEntity } from './file-object.entity';
import {
  CreateFileObjectDto,
  UpdateFileObjectDto,
} from './dto/create-file-object.dto';
import { GetFileObjectDto } from './dto/get-file-object.dto';

@Injectable()
export class FileObjectService {
  constructor(
    @InjectRepository(FileObjectEntity)
    readonly fileObjectRepo: Repository<FileObjectEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateFileObjectDto, user: JwtPayload) {
    return this.crmService.create('fileObject', { ...dto }, user);
  }

  findAll(query: GetFileObjectDto) {
    return this.crmService.findAll('fileObject', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('fileObject', id);
  }

  update(id: string, dto: UpdateFileObjectDto, user: JwtPayload) {
    return this.crmService.update('fileObject', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('fileObject', id);
  }
}
