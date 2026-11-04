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
  CreatePromotionDto,
  UpdatePromotionDto,
} from './dto/create-promotion.dto';
import { GetPromotionDto } from './dto/get-promotion.dto';
import { PromotionEntity } from './promotion.entity';

@Injectable()
export class PromotionService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreatePromotionDto, UpdatePromotionDto, GetPromotionDto>
> {
  constructor(
    @InjectRepository(PromotionEntity)
    readonly promotionRepo: Repository<PromotionEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'promotion', engine: crmService });
  }
}
