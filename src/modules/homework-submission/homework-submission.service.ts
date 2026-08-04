import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { HomeworkSubmissionEntity } from './homework-submission.entity';
import {
  CreateHomeworkSubmissionDto,
  UpdateHomeworkSubmissionDto,
} from './dto/create-homework-submission.dto';
import { GetHomeworkSubmissionDto } from './dto/get-homework-submission.dto';

@Injectable()
export class HomeworkSubmissionService {
  constructor(
    @InjectRepository(HomeworkSubmissionEntity)
    readonly homeworkSubmissionRepo: Repository<HomeworkSubmissionEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateHomeworkSubmissionDto, user: JwtPayload) {
    return this.crmService.create('homeworkSubmission', { ...dto }, user);
  }

  findAll(query: GetHomeworkSubmissionDto) {
    return this.crmService.findAll('homeworkSubmission', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('homeworkSubmission', id);
  }

  update(id: string, dto: UpdateHomeworkSubmissionDto, user: JwtPayload) {
    return this.crmService.update('homeworkSubmission', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('homeworkSubmission', id);
  }
}
