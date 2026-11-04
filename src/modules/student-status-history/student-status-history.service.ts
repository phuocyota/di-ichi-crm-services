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
  CreateStudentStatusHistoryDto,
  UpdateStudentStatusHistoryDto,
} from './dto/create-student-status-history.dto';
import { GetStudentStatusHistoryDto } from './dto/get-student-status-history.dto';
import { StudentStatusHistoryEntity } from './student-status-history.entity';

@Injectable()
export class StudentStatusHistoryService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateStudentStatusHistoryDto,
    UpdateStudentStatusHistoryDto,
    GetStudentStatusHistoryDto
  >
> {
  constructor(
    @InjectRepository(StudentStatusHistoryEntity)
    readonly studentStatusHistoryRepo: Repository<StudentStatusHistoryEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'studentStatusHistory', engine: crmService });
  }
}
