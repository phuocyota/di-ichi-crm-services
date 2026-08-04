import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { PositionEntity } from './position.entity';
import {
  CreatePositionDto,
  UpdatePositionDto,
} from './dto/create-position.dto';
import { GetPositionDto } from './dto/get-position.dto';

@Injectable()
export class PositionService {
  constructor(
    @InjectRepository(PositionEntity)
    readonly positionRepo: Repository<PositionEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreatePositionDto, user: JwtPayload) {
    return this.crmService.create('position', { ...dto }, user);
  }

  findAll(query: GetPositionDto) {
    return this.crmService.findAll('position', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('position', id);
  }

  update(id: string, dto: UpdatePositionDto, user: JwtPayload) {
    return this.crmService.update('position', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('position', id);
  }
}
