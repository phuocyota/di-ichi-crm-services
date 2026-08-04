import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { StudentCertificateEntity } from './student-certificate.entity';
import {
  CreateStudentCertificateDto,
  UpdateStudentCertificateDto,
} from './dto/create-student-certificate.dto';
import { GetStudentCertificateDto } from './dto/get-student-certificate.dto';

@Injectable()
export class StudentCertificateService {
  constructor(
    @InjectRepository(StudentCertificateEntity)
    readonly studentCertificateRepo: Repository<StudentCertificateEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateStudentCertificateDto, user: JwtPayload) {
    return this.crmService.create('studentCertificate', { ...dto }, user);
  }

  findAll(query: GetStudentCertificateDto) {
    return this.crmService.findAll('studentCertificate', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('studentCertificate', id);
  }

  update(id: string, dto: UpdateStudentCertificateDto, user: JwtPayload) {
    return this.crmService.update('studentCertificate', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('studentCertificate', id);
  }
}
