import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ScoreEntity } from './score.entity';
import { CreateScoreDto, UpdateScoreDto } from './dto/create-score.dto';
import { GetScoreDto } from './dto/get-score.dto';

@Injectable()
export class ScoreService {
  constructor(
    @InjectRepository(ScoreEntity)
    readonly scoreRepo: Repository<ScoreEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateScoreDto, user: JwtPayload) {
    return this.crmService.create('score', { ...dto }, user);
  }

  findAll(query: GetScoreDto) {
    return this.crmService.findAll('score', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('score', id);
  }

  update(id: string, dto: UpdateScoreDto, user: JwtPayload) {
    return this.crmService.update('score', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('score', id);
  }
}
