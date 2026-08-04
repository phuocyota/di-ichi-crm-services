import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { TransactionPromotionEntity } from './transaction-promotion.entity';
import {
  CreateTransactionPromotionDto,
  UpdateTransactionPromotionDto,
} from './dto/create-transaction-promotion.dto';
import { GetTransactionPromotionDto } from './dto/get-transaction-promotion.dto';

@Injectable()
export class TransactionPromotionService {
  constructor(
    @InjectRepository(TransactionPromotionEntity)
    readonly transactionPromotionRepo: Repository<TransactionPromotionEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateTransactionPromotionDto, user: JwtPayload) {
    return this.crmService.create('transactionPromotion', { ...dto }, user);
  }

  findAll(query: GetTransactionPromotionDto) {
    return this.crmService.findAll('transactionPromotion', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('transactionPromotion', id);
  }

  update(id: string, dto: UpdateTransactionPromotionDto, user: JwtPayload) {
    return this.crmService.update('transactionPromotion', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('transactionPromotion', id);
  }
}
