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
  CreateTransactionScholarshipDto,
  UpdateTransactionScholarshipDto,
} from './dto/create-transaction-scholarship.dto';
import { GetTransactionScholarshipDto } from './dto/get-transaction-scholarship.dto';
import { TransactionScholarshipEntity } from './transaction-scholarship.entity';

@Injectable()
export class TransactionScholarshipService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateTransactionScholarshipDto,
    UpdateTransactionScholarshipDto,
    GetTransactionScholarshipDto
  >
> {
  constructor(
    @InjectRepository(TransactionScholarshipEntity)
    readonly transactionScholarshipRepo: Repository<TransactionScholarshipEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'transactionScholarship', engine: crmService });
  }
}
