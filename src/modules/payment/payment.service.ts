import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { CreatePaymentDto, UpdatePaymentDto } from './dto/create-payment.dto';
import { GetPaymentDto } from './dto/get-payment.dto';
import { PaymentEntity } from './payment.entity';

@Injectable()
export class PaymentService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreatePaymentDto, UpdatePaymentDto, GetPaymentDto>
> {
  constructor(
    @InjectRepository(PaymentEntity)
    readonly paymentRepo: Repository<PaymentEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'payment', engine: crmService });
  }
}
