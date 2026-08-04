import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ReceiptEntity } from './receipt.entity';
import { CreateReceiptDto, UpdateReceiptDto } from './dto/create-receipt.dto';
import { GetReceiptDto } from './dto/get-receipt.dto';

@Injectable()
export class ReceiptService {
  constructor(
    @InjectRepository(ReceiptEntity)
    readonly receiptRepo: Repository<ReceiptEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateReceiptDto, user: JwtPayload) {
    return this.crmService.create('receipt', { ...dto }, user);
  }

  findAll(query: GetReceiptDto) {
    return this.crmService.findAll('receipt', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('receipt', id);
  }

  update(id: string, dto: UpdateReceiptDto, user: JwtPayload) {
    return this.crmService.update('receipt', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('receipt', id);
  }
}
