import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ClassStaffEntity } from './class-staff.entity';
import {
  CreateClassStaffDto,
  UpdateClassStaffDto,
} from './dto/create-class-staff.dto';
import { GetClassStaffDto } from './dto/get-class-staff.dto';

@Injectable()
export class ClassStaffService {
  constructor(
    @InjectRepository(ClassStaffEntity)
    readonly classStaffRepo: Repository<ClassStaffEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateClassStaffDto, user: JwtPayload) {
    return this.crmService.create('classStaff', { ...dto }, user);
  }

  findAll(query: GetClassStaffDto) {
    return this.crmService.findAll('classStaff', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('classStaff', id);
  }

  update(id: string, dto: UpdateClassStaffDto, user: JwtPayload) {
    return this.crmService.update('classStaff', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('classStaff', id);
  }
}
