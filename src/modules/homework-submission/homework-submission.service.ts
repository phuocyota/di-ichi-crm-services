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
  CreateHomeworkSubmissionDto,
  UpdateHomeworkSubmissionDto,
} from './dto/create-homework-submission.dto';
import { GetHomeworkSubmissionDto } from './dto/get-homework-submission.dto';
import { HomeworkSubmissionEntity } from './homework-submission.entity';

@Injectable()
export class HomeworkSubmissionService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateHomeworkSubmissionDto,
    UpdateHomeworkSubmissionDto,
    GetHomeworkSubmissionDto
  >
> {
  constructor(
    @InjectRepository(HomeworkSubmissionEntity)
    readonly homeworkSubmissionRepo: Repository<HomeworkSubmissionEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'homeworkSubmission', engine: crmService });
  }
}
