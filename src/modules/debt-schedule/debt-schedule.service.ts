import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { DebtScheduleEntity } from './debt-schedule.entity';
import {
  CreateDebtScheduleDto,
  UpdateDebtScheduleDto,
} from './dto/create-debt-schedule.dto';
import { GetDebtScheduleDto } from './dto/get-debt-schedule.dto';

@Injectable()
export class DebtScheduleService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateDebtScheduleDto,
    UpdateDebtScheduleDto,
    GetDebtScheduleDto
  >
> {
  constructor(
    @InjectRepository(DebtScheduleEntity)
    readonly debtScheduleRepo: Repository<DebtScheduleEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'debtSchedule', engine: crmService });
  }
}
