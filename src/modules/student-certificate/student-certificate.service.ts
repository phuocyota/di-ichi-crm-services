import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import {
  CreateStudentCertificateDto,
  UpdateStudentCertificateDto,
} from './dto/create-student-certificate.dto';
import { GetStudentCertificateDto } from './dto/get-student-certificate.dto';
import { StudentCertificateEntity } from './student-certificate.entity';

@Injectable()
export class StudentCertificateService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateStudentCertificateDto,
    UpdateStudentCertificateDto,
    GetStudentCertificateDto
  >
> {
  constructor(
    @InjectRepository(StudentCertificateEntity)
    readonly studentCertificateRepo: Repository<StudentCertificateEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'studentCertificate', engine: crmService });
  }
}
