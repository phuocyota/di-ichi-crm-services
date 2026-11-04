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
  CreateQrPaymentDto,
  UpdateQrPaymentDto,
} from './dto/create-qr-payment.dto';
import { GetQrPaymentDto } from './dto/get-qr-payment.dto';
import { QrPaymentEntity } from './qr-payment.entity';

@Injectable()
export class QrPaymentService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateQrPaymentDto, UpdateQrPaymentDto, GetQrPaymentDto>
> {
  constructor(
    @InjectRepository(QrPaymentEntity)
    readonly qrPaymentRepo: Repository<QrPaymentEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'qrPayment', engine: crmService });
  }
}
