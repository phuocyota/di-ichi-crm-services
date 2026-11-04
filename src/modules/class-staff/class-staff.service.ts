import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { ClassStaffEntity } from './class-staff.entity';
import {
  CreateClassStaffDto,
  UpdateClassStaffDto,
} from './dto/create-class-staff.dto';
import { GetClassStaffDto } from './dto/get-class-staff.dto';

@Injectable()
export class ClassStaffService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateClassStaffDto,
    UpdateClassStaffDto,
    GetClassStaffDto
  >
> {
  constructor(
    @InjectRepository(ClassStaffEntity)
    readonly classStaffRepo: Repository<ClassStaffEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'classStaff', engine: crmService });
  }
}
