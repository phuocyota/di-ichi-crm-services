import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { PaymentEntity } from './payment.entity';
import { CreatePaymentDto, UpdatePaymentDto } from './dto/create-payment.dto';
import { GetPaymentDto } from './dto/get-payment.dto';

@Injectable()
export class PaymentService {
  constructor(
    @InjectRepository(PaymentEntity)
    readonly paymentRepo: Repository<PaymentEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreatePaymentDto, user: JwtPayload) {
    return this.crmService.create('payment', { ...dto }, user);
  }

  findAll(query: GetPaymentDto) {
    return this.crmService.findAll('payment', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('payment', id);
  }

  update(id: string, dto: UpdatePaymentDto, user: JwtPayload) {
    return this.crmService.update('payment', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('payment', id);
  }
}
