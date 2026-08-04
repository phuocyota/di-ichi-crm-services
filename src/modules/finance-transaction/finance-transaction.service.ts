import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { FinanceTransactionEntity } from './finance-transaction.entity';
import {
  CreateFinanceTransactionDto,
  UpdateFinanceTransactionDto,
} from './dto/create-finance-transaction.dto';
import { GetFinanceTransactionDto } from './dto/get-finance-transaction.dto';

@Injectable()
export class FinanceTransactionService {
  constructor(
    @InjectRepository(FinanceTransactionEntity)
    readonly financeTransactionRepo: Repository<FinanceTransactionEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateFinanceTransactionDto, user: JwtPayload) {
    return this.crmService.create('financeTransaction', { ...dto }, user);
  }

  findAll(query: GetFinanceTransactionDto) {
    return this.crmService.findAll('financeTransaction', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('financeTransaction', id);
  }

  update(id: string, dto: UpdateFinanceTransactionDto, user: JwtPayload) {
    return this.crmService.update('financeTransaction', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('financeTransaction', id);
  }
}
