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
  CreateSpecialtyDto,
  UpdateSpecialtyDto,
} from './dto/create-specialty.dto';
import { GetSpecialtyDto } from './dto/get-specialty.dto';
import { SpecialtyEntity } from './specialty.entity';

@Injectable()
export class SpecialtyService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateSpecialtyDto, UpdateSpecialtyDto, GetSpecialtyDto>
> {
  constructor(
    @InjectRepository(SpecialtyEntity)
    readonly specialtyRepo: Repository<SpecialtyEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'specialty', engine: crmService });
  }
}
