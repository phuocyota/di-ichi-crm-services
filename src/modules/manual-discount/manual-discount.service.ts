import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ManualDiscountEntity } from './manual-discount.entity';
import {
  CreateManualDiscountDto,
  UpdateManualDiscountDto,
} from './dto/create-manual-discount.dto';
import { GetManualDiscountDto } from './dto/get-manual-discount.dto';

@Injectable()
export class ManualDiscountService {
  constructor(
    @InjectRepository(ManualDiscountEntity)
    readonly manualDiscountRepo: Repository<ManualDiscountEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateManualDiscountDto, user: JwtPayload) {
    return this.crmService.create('manualDiscount', { ...dto }, user);
  }

  findAll(query: GetManualDiscountDto) {
    return this.crmService.findAll('manualDiscount', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('manualDiscount', id);
  }

  update(id: string, dto: UpdateManualDiscountDto, user: JwtPayload) {
    return this.crmService.update('manualDiscount', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('manualDiscount', id);
  }
}
