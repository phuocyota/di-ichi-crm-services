import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { EnrollmentEntity } from './enrollment.entity';
import {
  CreateEnrollmentDto,
  UpdateEnrollmentDto,
} from './dto/create-enrollment.dto';
import { GetEnrollmentDto } from './dto/get-enrollment.dto';

@Injectable()
export class EnrollmentService {
  constructor(
    @InjectRepository(EnrollmentEntity)
    readonly enrollmentRepo: Repository<EnrollmentEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateEnrollmentDto, user: JwtPayload) {
    return this.crmService.create('enrollment', { ...dto }, user);
  }

  findAll(query: GetEnrollmentDto) {
    return this.crmService.findAll('enrollment', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('enrollment', id);
  }

  update(id: string, dto: UpdateEnrollmentDto, user: JwtPayload) {
    return this.crmService.update('enrollment', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('enrollment', id);
  }
}
