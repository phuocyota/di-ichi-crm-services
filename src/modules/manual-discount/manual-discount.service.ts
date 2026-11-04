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
  CreateManualDiscountDto,
  UpdateManualDiscountDto,
} from './dto/create-manual-discount.dto';
import { GetManualDiscountDto } from './dto/get-manual-discount.dto';
import { ManualDiscountEntity } from './manual-discount.entity';

@Injectable()
export class ManualDiscountService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateManualDiscountDto,
    UpdateManualDiscountDto,
    GetManualDiscountDto
  >
> {
  constructor(
    @InjectRepository(ManualDiscountEntity)
    readonly manualDiscountRepo: Repository<ManualDiscountEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'manualDiscount', engine: crmService });
  }
}
