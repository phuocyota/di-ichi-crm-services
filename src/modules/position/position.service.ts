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
  CreatePositionDto,
  UpdatePositionDto,
} from './dto/create-position.dto';
import { GetPositionDto } from './dto/get-position.dto';
import { PositionEntity } from './position.entity';

@Injectable()
export class PositionService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreatePositionDto, UpdatePositionDto, GetPositionDto>
> {
  constructor(
    @InjectRepository(PositionEntity)
    readonly positionRepo: Repository<PositionEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'position', engine: crmService });
  }
}
