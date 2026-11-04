import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { AttendanceRecordEntity } from './attendance-record.entity';
import {
  CreateAttendanceRecordDto,
  UpdateAttendanceRecordDto,
} from './dto/create-attendance-record.dto';
import { GetAttendanceRecordDto } from './dto/get-attendance-record.dto';

@Injectable()
export class AttendanceRecordService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateAttendanceRecordDto,
    UpdateAttendanceRecordDto,
    GetAttendanceRecordDto
  >
> {
  constructor(
    @InjectRepository(AttendanceRecordEntity)
    readonly attendanceRecordRepo: Repository<AttendanceRecordEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'attendanceRecord', engine: crmService });
  }
}
