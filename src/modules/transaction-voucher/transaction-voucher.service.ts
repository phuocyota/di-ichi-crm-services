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
  CreateTransactionVoucherDto,
  UpdateTransactionVoucherDto,
} from './dto/create-transaction-voucher.dto';
import { GetTransactionVoucherDto } from './dto/get-transaction-voucher.dto';
import { TransactionVoucherEntity } from './transaction-voucher.entity';

@Injectable()
export class TransactionVoucherService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateTransactionVoucherDto,
    UpdateTransactionVoucherDto,
    GetTransactionVoucherDto
  >
> {
  constructor(
    @InjectRepository(TransactionVoucherEntity)
    readonly transactionVoucherRepo: Repository<TransactionVoucherEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'transactionVoucher', engine: crmService });
  }
}
