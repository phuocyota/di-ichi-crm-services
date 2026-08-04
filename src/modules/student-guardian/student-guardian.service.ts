import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { StudentGuardianEntity } from './student-guardian.entity';
import {
  CreateStudentGuardianDto,
  UpdateStudentGuardianDto,
} from './dto/create-student-guardian.dto';
import { GetStudentGuardianDto } from './dto/get-student-guardian.dto';

@Injectable()
export class StudentGuardianService {
  constructor(
    @InjectRepository(StudentGuardianEntity)
    readonly studentGuardianRepo: Repository<StudentGuardianEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateStudentGuardianDto, user: JwtPayload) {
    return this.crmService.create('studentGuardian', { ...dto }, user);
  }

  findAll(query: GetStudentGuardianDto) {
    return this.crmService.findAll('studentGuardian', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('studentGuardian', id);
  }

  update(id: string, dto: UpdateStudentGuardianDto, user: JwtPayload) {
    return this.crmService.update('studentGuardian', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('studentGuardian', id);
  }
}
