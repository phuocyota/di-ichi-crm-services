import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { StaffCertificateEntity } from './staff-certificate.entity';
import {
  CreateStaffCertificateDto,
  UpdateStaffCertificateDto,
} from './dto/create-staff-certificate.dto';
import { GetStaffCertificateDto } from './dto/get-staff-certificate.dto';

@Injectable()
export class StaffCertificateService {
  constructor(
    @InjectRepository(StaffCertificateEntity)
    readonly staffCertificateRepo: Repository<StaffCertificateEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateStaffCertificateDto, user: JwtPayload) {
    return this.crmService.create('staffCertificate', { ...dto }, user);
  }

  findAll(query: GetStaffCertificateDto) {
    return this.crmService.findAll('staffCertificate', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('staffCertificate', id);
  }

  update(id: string, dto: UpdateStaffCertificateDto, user: JwtPayload) {
    return this.crmService.update('staffCertificate', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('staffCertificate', id);
  }
}
