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
  CreateScholarshipDto,
  UpdateScholarshipDto,
} from './dto/create-scholarship.dto';
import { GetScholarshipDto } from './dto/get-scholarship.dto';
import { ScholarshipEntity } from './scholarship.entity';

@Injectable()
export class ScholarshipService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateScholarshipDto,
    UpdateScholarshipDto,
    GetScholarshipDto
  >
> {
  constructor(
    @InjectRepository(ScholarshipEntity)
    readonly scholarshipRepo: Repository<ScholarshipEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'scholarship', engine: crmService });
  }
}
