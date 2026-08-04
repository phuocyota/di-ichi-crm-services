import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ScholarshipEntity } from './scholarship.entity';
import {
  CreateScholarshipDto,
  UpdateScholarshipDto,
} from './dto/create-scholarship.dto';
import { GetScholarshipDto } from './dto/get-scholarship.dto';

@Injectable()
export class ScholarshipService {
  constructor(
    @InjectRepository(ScholarshipEntity)
    readonly scholarshipRepo: Repository<ScholarshipEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateScholarshipDto, user: JwtPayload) {
    return this.crmService.create('scholarship', { ...dto }, user);
  }

  findAll(query: GetScholarshipDto) {
    return this.crmService.findAll('scholarship', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('scholarship', id);
  }

  update(id: string, dto: UpdateScholarshipDto, user: JwtPayload) {
    return this.crmService.update('scholarship', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('scholarship', id);
  }
}
