import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { StudentEntity } from './student.entity';
import { CreateStudentDto, UpdateStudentDto } from './dto/create-student.dto';
import { GetStudentDto } from './dto/get-student.dto';

@Injectable()
export class StudentService {
  constructor(
    @InjectRepository(StudentEntity)
    readonly studentRepo: Repository<StudentEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateStudentDto, user: JwtPayload) {
    return this.crmService.create('student', { ...dto }, user);
  }

  findAll(query: GetStudentDto) {
    return this.crmService.findAll('student', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('student', id);
  }

  update(id: string, dto: UpdateStudentDto, user: JwtPayload) {
    return this.crmService.update('student', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('student', id);
  }
}
