import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { QrPaymentEntity } from './qr-payment.entity';
import {
  CreateQrPaymentDto,
  UpdateQrPaymentDto,
} from './dto/create-qr-payment.dto';
import { GetQrPaymentDto } from './dto/get-qr-payment.dto';

@Injectable()
export class QrPaymentService {
  constructor(
    @InjectRepository(QrPaymentEntity)
    readonly qrPaymentRepo: Repository<QrPaymentEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateQrPaymentDto, user: JwtPayload) {
    return this.crmService.create('qrPayment', { ...dto }, user);
  }

  findAll(query: GetQrPaymentDto) {
    return this.crmService.findAll('qrPayment', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('qrPayment', id);
  }

  update(id: string, dto: UpdateQrPaymentDto, user: JwtPayload) {
    return this.crmService.update('qrPayment', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('qrPayment', id);
  }
}
