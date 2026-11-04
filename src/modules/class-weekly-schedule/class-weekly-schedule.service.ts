import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { ClassWeeklyScheduleEntity } from './class-weekly-schedule.entity';
import {
  CreateClassWeeklyScheduleDto,
  UpdateClassWeeklyScheduleDto,
} from './dto/create-class-weekly-schedule.dto';
import { GetClassWeeklyScheduleDto } from './dto/get-class-weekly-schedule.dto';

@Injectable()
export class ClassWeeklyScheduleService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateClassWeeklyScheduleDto,
    UpdateClassWeeklyScheduleDto,
    GetClassWeeklyScheduleDto
  >
> {
  constructor(
    @InjectRepository(ClassWeeklyScheduleEntity)
    readonly classWeeklyScheduleRepo: Repository<ClassWeeklyScheduleEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'classWeeklySchedule', engine: crmService });
  }
}
