import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { RefundEntity } from './refund.entity';
import { CreateRefundDto, UpdateRefundDto } from './dto/create-refund.dto';
import { GetRefundDto } from './dto/get-refund.dto';

@Injectable()
export class RefundService {
  constructor(
    @InjectRepository(RefundEntity)
    readonly refundRepo: Repository<RefundEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateRefundDto, user: JwtPayload) {
    return this.crmService.create('refund', { ...dto }, user);
  }

  findAll(query: GetRefundDto) {
    return this.crmService.findAll('refund', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('refund', id);
  }

  update(id: string, dto: UpdateRefundDto, user: JwtPayload) {
    return this.crmService.update('refund', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('refund', id);
  }
}
