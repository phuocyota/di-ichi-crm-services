import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { PromotionEntity } from './promotion.entity';
import {
  CreatePromotionDto,
  UpdatePromotionDto,
} from './dto/create-promotion.dto';
import { GetPromotionDto } from './dto/get-promotion.dto';

@Injectable()
export class PromotionService {
  constructor(
    @InjectRepository(PromotionEntity)
    readonly promotionRepo: Repository<PromotionEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreatePromotionDto, user: JwtPayload) {
    return this.crmService.create('promotion', { ...dto }, user);
  }

  findAll(query: GetPromotionDto) {
    return this.crmService.findAll('promotion', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('promotion', id);
  }

  update(id: string, dto: UpdatePromotionDto, user: JwtPayload) {
    return this.crmService.update('promotion', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('promotion', id);
  }
}
