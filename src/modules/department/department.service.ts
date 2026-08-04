import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { DepartmentEntity } from './department.entity';
import {
  CreateDepartmentDto,
  UpdateDepartmentDto,
} from './dto/create-department.dto';
import { GetDepartmentDto } from './dto/get-department.dto';

@Injectable()
export class DepartmentService {
  constructor(
    @InjectRepository(DepartmentEntity)
    readonly departmentRepo: Repository<DepartmentEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateDepartmentDto, user: JwtPayload) {
    return this.crmService.create('department', { ...dto }, user);
  }

  findAll(query: GetDepartmentDto) {
    return this.crmService.findAll('department', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('department', id);
  }

  update(id: string, dto: UpdateDepartmentDto, user: JwtPayload) {
    return this.crmService.update('department', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('department', id);
  }
}
