import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { DebtScheduleEntity } from './debt-schedule.entity';
import {
  CreateDebtScheduleDto,
  UpdateDebtScheduleDto,
} from './dto/create-debt-schedule.dto';
import { GetDebtScheduleDto } from './dto/get-debt-schedule.dto';

@Injectable()
export class DebtScheduleService {
  constructor(
    @InjectRepository(DebtScheduleEntity)
    readonly debtScheduleRepo: Repository<DebtScheduleEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateDebtScheduleDto, user: JwtPayload) {
    return this.crmService.create('debtSchedule', { ...dto }, user);
  }

  findAll(query: GetDebtScheduleDto) {
    return this.crmService.findAll('debtSchedule', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('debtSchedule', id);
  }

  update(id: string, dto: UpdateDebtScheduleDto, user: JwtPayload) {
    return this.crmService.update('debtSchedule', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('debtSchedule', id);
  }
}
