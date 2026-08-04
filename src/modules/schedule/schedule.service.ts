import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ScheduleEntity } from './schedule.entity';
import {
  CreateScheduleDto,
  UpdateScheduleDto,
} from './dto/create-schedule.dto';
import { GetScheduleDto } from './dto/get-schedule.dto';

@Injectable()
export class ScheduleService {
  constructor(
    @InjectRepository(ScheduleEntity)
    readonly scheduleRepo: Repository<ScheduleEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateScheduleDto, user: JwtPayload) {
    return this.crmService.create('schedule', { ...dto }, user);
  }

  findAll(query: GetScheduleDto) {
    return this.crmService.findAll('schedule', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('schedule', id);
  }

  update(id: string, dto: UpdateScheduleDto, user: JwtPayload) {
    return this.crmService.update('schedule', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('schedule', id);
  }
}
