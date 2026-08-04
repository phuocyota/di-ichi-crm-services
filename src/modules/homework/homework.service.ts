import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { HomeworkEntity } from './homework.entity';
import {
  CreateHomeworkDto,
  UpdateHomeworkDto,
} from './dto/create-homework.dto';
import { GetHomeworkDto } from './dto/get-homework.dto';

@Injectable()
export class HomeworkService {
  constructor(
    @InjectRepository(HomeworkEntity)
    readonly homeworkRepo: Repository<HomeworkEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateHomeworkDto, user: JwtPayload) {
    return this.crmService.create('homework', { ...dto }, user);
  }

  findAll(query: GetHomeworkDto) {
    return this.crmService.findAll('homework', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('homework', id);
  }

  update(id: string, dto: UpdateHomeworkDto, user: JwtPayload) {
    return this.crmService.update('homework', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('homework', id);
  }
}
