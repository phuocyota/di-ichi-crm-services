import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { StaffEntity } from './staff.entity';
import { CreateStaffDto, UpdateStaffDto } from './dto/create-staff.dto';
import { GetStaffDto } from './dto/get-staff.dto';

@Injectable()
export class StaffService {
  constructor(
    @InjectRepository(StaffEntity)
    readonly staffRepo: Repository<StaffEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateStaffDto, user: JwtPayload) {
    return this.crmService.create('staff', { ...dto }, user);
  }

  findAll(query: GetStaffDto) {
    return this.crmService.findAll('staff', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('staff', id);
  }

  update(id: string, dto: UpdateStaffDto, user: JwtPayload) {
    return this.crmService.update('staff', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('staff', id);
  }
}
