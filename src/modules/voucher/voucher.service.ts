import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { VoucherEntity } from './voucher.entity';
import { CreateVoucherDto, UpdateVoucherDto } from './dto/create-voucher.dto';
import { GetVoucherDto } from './dto/get-voucher.dto';

@Injectable()
export class VoucherService {
  constructor(
    @InjectRepository(VoucherEntity)
    readonly voucherRepo: Repository<VoucherEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateVoucherDto, user: JwtPayload) {
    return this.crmService.create('voucher', { ...dto }, user);
  }

  findAll(query: GetVoucherDto) {
    return this.crmService.findAll('voucher', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('voucher', id);
  }

  update(id: string, dto: UpdateVoucherDto, user: JwtPayload) {
    return this.crmService.update('voucher', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('voucher', id);
  }
}
