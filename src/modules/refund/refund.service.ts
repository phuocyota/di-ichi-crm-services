import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { CreateRefundDto, UpdateRefundDto } from './dto/create-refund.dto';
import { GetRefundDto } from './dto/get-refund.dto';
import { RefundEntity } from './refund.entity';

@Injectable()
export class RefundService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateRefundDto, UpdateRefundDto, GetRefundDto>
> {
  constructor(
    @InjectRepository(RefundEntity)
    readonly refundRepo: Repository<RefundEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'refund', engine: crmService });
  }
}
