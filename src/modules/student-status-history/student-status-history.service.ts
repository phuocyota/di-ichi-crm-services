import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { StudentStatusHistoryEntity } from './student-status-history.entity';
import {
  CreateStudentStatusHistoryDto,
  UpdateStudentStatusHistoryDto,
} from './dto/create-student-status-history.dto';
import { GetStudentStatusHistoryDto } from './dto/get-student-status-history.dto';

@Injectable()
export class StudentStatusHistoryService {
  constructor(
    @InjectRepository(StudentStatusHistoryEntity)
    readonly studentStatusHistoryRepo: Repository<StudentStatusHistoryEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateStudentStatusHistoryDto, user: JwtPayload) {
    return this.crmService.create('studentStatusHistory', { ...dto }, user);
  }

  findAll(query: GetStudentStatusHistoryDto) {
    return this.crmService.findAll('studentStatusHistory', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('studentStatusHistory', id);
  }

  update(id: string, dto: UpdateStudentStatusHistoryDto, user: JwtPayload) {
    return this.crmService.update('studentStatusHistory', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('studentStatusHistory', id);
  }
}
