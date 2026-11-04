import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { CreateScoreDto, UpdateScoreDto } from './dto/create-score.dto';
import { GetScoreDto } from './dto/get-score.dto';
import { ScoreEntity } from './score.entity';

@Injectable()
export class ScoreService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateScoreDto, UpdateScoreDto, GetScoreDto>
> {
  constructor(
    @InjectRepository(ScoreEntity)
    readonly scoreRepo: Repository<ScoreEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'score', engine: crmService });
  }
}
