import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import {
  CreateFileObjectDto,
  UpdateFileObjectDto,
} from './dto/create-file-object.dto';
import { GetFileObjectDto } from './dto/get-file-object.dto';
import { FileObjectEntity } from './file-object.entity';

@Injectable()
export class FileObjectService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateFileObjectDto,
    UpdateFileObjectDto,
    GetFileObjectDto
  >
> {
  constructor(
    @InjectRepository(FileObjectEntity)
    readonly fileObjectRepo: Repository<FileObjectEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'fileObject', engine: crmService });
  }
}
