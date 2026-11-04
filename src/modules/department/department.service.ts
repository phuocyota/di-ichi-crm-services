import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { DepartmentEntity } from './department.entity';
import {
  CreateDepartmentDto,
  UpdateDepartmentDto,
} from './dto/create-department.dto';
import { GetDepartmentDto } from './dto/get-department.dto';

@Injectable()
export class DepartmentService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateDepartmentDto,
    UpdateDepartmentDto,
    GetDepartmentDto
  >
> {
  constructor(
    @InjectRepository(DepartmentEntity)
    readonly departmentRepo: Repository<DepartmentEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'department', engine: crmService });
  }
}
