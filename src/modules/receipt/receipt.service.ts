import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { CreateReceiptDto, UpdateReceiptDto } from './dto/create-receipt.dto';
import { GetReceiptDto } from './dto/get-receipt.dto';
import { ReceiptEntity } from './receipt.entity';

@Injectable()
export class ReceiptService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateReceiptDto, UpdateReceiptDto, GetReceiptDto>
> {
  constructor(
    @InjectRepository(ReceiptEntity)
    readonly receiptRepo: Repository<ReceiptEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'receipt', engine: crmService });
  }
}
