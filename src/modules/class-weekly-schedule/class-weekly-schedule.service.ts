import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ClassWeeklyScheduleEntity } from './class-weekly-schedule.entity';
import {
  CreateClassWeeklyScheduleDto,
  UpdateClassWeeklyScheduleDto,
} from './dto/create-class-weekly-schedule.dto';
import { GetClassWeeklyScheduleDto } from './dto/get-class-weekly-schedule.dto';

@Injectable()
export class ClassWeeklyScheduleService {
  constructor(
    @InjectRepository(ClassWeeklyScheduleEntity)
    readonly classWeeklyScheduleRepo: Repository<ClassWeeklyScheduleEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateClassWeeklyScheduleDto, user: JwtPayload) {
    return this.crmService.create('classWeeklySchedule', { ...dto }, user);
  }

  findAll(query: GetClassWeeklyScheduleDto) {
    return this.crmService.findAll('classWeeklySchedule', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('classWeeklySchedule', id);
  }

  update(id: string, dto: UpdateClassWeeklyScheduleDto, user: JwtPayload) {
    return this.crmService.update('classWeeklySchedule', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('classWeeklySchedule', id);
  }
}
