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
  CreateHomeworkDto,
  UpdateHomeworkDto,
} from './dto/create-homework.dto';
import { GetHomeworkDto } from './dto/get-homework.dto';
import { HomeworkEntity } from './homework.entity';

@Injectable()
export class HomeworkService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateHomeworkDto, UpdateHomeworkDto, GetHomeworkDto>
> {
  constructor(
    @InjectRepository(HomeworkEntity)
    readonly homeworkRepo: Repository<HomeworkEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'homework', engine: crmService });
  }
}
