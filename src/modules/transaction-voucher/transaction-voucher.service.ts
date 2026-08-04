import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { TransactionVoucherEntity } from './transaction-voucher.entity';
import {
  CreateTransactionVoucherDto,
  UpdateTransactionVoucherDto,
} from './dto/create-transaction-voucher.dto';
import { GetTransactionVoucherDto } from './dto/get-transaction-voucher.dto';

@Injectable()
export class TransactionVoucherService {
  constructor(
    @InjectRepository(TransactionVoucherEntity)
    readonly transactionVoucherRepo: Repository<TransactionVoucherEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateTransactionVoucherDto, user: JwtPayload) {
    return this.crmService.create('transactionVoucher', { ...dto }, user);
  }

  findAll(query: GetTransactionVoucherDto) {
    return this.crmService.findAll('transactionVoucher', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('transactionVoucher', id);
  }

  update(id: string, dto: UpdateTransactionVoucherDto, user: JwtPayload) {
    return this.crmService.update('transactionVoucher', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('transactionVoucher', id);
  }
}
