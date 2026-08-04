import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { TransactionScholarshipEntity } from './transaction-scholarship.entity';
import {
  CreateTransactionScholarshipDto,
  UpdateTransactionScholarshipDto,
} from './dto/create-transaction-scholarship.dto';
import { GetTransactionScholarshipDto } from './dto/get-transaction-scholarship.dto';

@Injectable()
export class TransactionScholarshipService {
  constructor(
    @InjectRepository(TransactionScholarshipEntity)
    readonly transactionScholarshipRepo: Repository<TransactionScholarshipEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateTransactionScholarshipDto, user: JwtPayload) {
    return this.crmService.create('transactionScholarship', { ...dto }, user);
  }

  findAll(query: GetTransactionScholarshipDto) {
    return this.crmService.findAll('transactionScholarship', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('transactionScholarship', id);
  }

  update(id: string, dto: UpdateTransactionScholarshipDto, user: JwtPayload) {
    return this.crmService.update(
      'transactionScholarship',
      id,
      { ...dto },
      user,
    );
  }

  remove(id: string) {
    return this.crmService.remove('transactionScholarship', id);
  }
}
