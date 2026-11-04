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
  CreateFinanceTransactionDto,
  UpdateFinanceTransactionDto,
} from './dto/create-finance-transaction.dto';
import { GetFinanceTransactionDto } from './dto/get-finance-transaction.dto';
import { FinanceTransactionEntity } from './finance-transaction.entity';

@Injectable()
export class FinanceTransactionService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateFinanceTransactionDto,
    UpdateFinanceTransactionDto,
    GetFinanceTransactionDto
  >
> {
  constructor(
    @InjectRepository(FinanceTransactionEntity)
    readonly financeTransactionRepo: Repository<FinanceTransactionEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'financeTransaction', engine: crmService });
  }
}
