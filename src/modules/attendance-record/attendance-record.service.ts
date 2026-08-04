import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { AttendanceRecordEntity } from './attendance-record.entity';
import {
  CreateAttendanceRecordDto,
  UpdateAttendanceRecordDto,
} from './dto/create-attendance-record.dto';
import { GetAttendanceRecordDto } from './dto/get-attendance-record.dto';

@Injectable()
export class AttendanceRecordService {
  constructor(
    @InjectRepository(AttendanceRecordEntity)
    readonly attendanceRecordRepo: Repository<AttendanceRecordEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateAttendanceRecordDto, user: JwtPayload) {
    return this.crmService.create('attendanceRecord', { ...dto }, user);
  }

  findAll(query: GetAttendanceRecordDto) {
    return this.crmService.findAll('attendanceRecord', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('attendanceRecord', id);
  }

  update(id: string, dto: UpdateAttendanceRecordDto, user: JwtPayload) {
    return this.crmService.update('attendanceRecord', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('attendanceRecord', id);
  }
}
