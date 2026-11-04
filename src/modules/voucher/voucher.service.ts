import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { CreateVoucherDto, UpdateVoucherDto } from './dto/create-voucher.dto';
import { GetVoucherDto } from './dto/get-voucher.dto';
import { VoucherEntity } from './voucher.entity';

@Injectable()
export class VoucherService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateVoucherDto, UpdateVoucherDto, GetVoucherDto>
> {
  constructor(
    @InjectRepository(VoucherEntity)
    readonly voucherRepo: Repository<VoucherEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'voucher', engine: crmService });
  }
}
