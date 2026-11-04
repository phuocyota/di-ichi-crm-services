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
  CreateEnrollmentDto,
  UpdateEnrollmentDto,
} from './dto/create-enrollment.dto';
import { GetEnrollmentDto } from './dto/get-enrollment.dto';
import { EnrollmentEntity } from './enrollment.entity';

@Injectable()
export class EnrollmentService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateEnrollmentDto,
    UpdateEnrollmentDto,
    GetEnrollmentDto
  >
> {
  constructor(
    @InjectRepository(EnrollmentEntity)
    readonly enrollmentRepo: Repository<EnrollmentEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'enrollment', engine: crmService });
  }
}
