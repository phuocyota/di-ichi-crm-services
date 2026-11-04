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
  CreateStaffCertificateDto,
  UpdateStaffCertificateDto,
} from './dto/create-staff-certificate.dto';
import { GetStaffCertificateDto } from './dto/get-staff-certificate.dto';
import { StaffCertificateEntity } from './staff-certificate.entity';

@Injectable()
export class StaffCertificateService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateStaffCertificateDto,
    UpdateStaffCertificateDto,
    GetStaffCertificateDto
  >
> {
  constructor(
    @InjectRepository(StaffCertificateEntity)
    readonly staffCertificateRepo: Repository<StaffCertificateEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'staffCertificate', engine: crmService });
  }
}
