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
  CreateTransactionPromotionDto,
  UpdateTransactionPromotionDto,
} from './dto/create-transaction-promotion.dto';
import { GetTransactionPromotionDto } from './dto/get-transaction-promotion.dto';
import { TransactionPromotionEntity } from './transaction-promotion.entity';

@Injectable()
export class TransactionPromotionService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateTransactionPromotionDto,
    UpdateTransactionPromotionDto,
    GetTransactionPromotionDto
  >
> {
  constructor(
    @InjectRepository(TransactionPromotionEntity)
    readonly transactionPromotionRepo: Repository<TransactionPromotionEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'transactionPromotion', engine: crmService });
  }
}
