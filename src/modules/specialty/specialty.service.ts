import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { SpecialtyEntity } from './specialty.entity';
import {
  CreateSpecialtyDto,
  UpdateSpecialtyDto,
} from './dto/create-specialty.dto';
import { GetSpecialtyDto } from './dto/get-specialty.dto';

@Injectable()
export class SpecialtyService {
  constructor(
    @InjectRepository(SpecialtyEntity)
    readonly specialtyRepo: Repository<SpecialtyEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateSpecialtyDto, user: JwtPayload) {
    return this.crmService.create('specialty', { ...dto }, user);
  }

  findAll(query: GetSpecialtyDto) {
    return this.crmService.findAll('specialty', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('specialty', id);
  }

  update(id: string, dto: UpdateSpecialtyDto, user: JwtPayload) {
    return this.crmService.update('specialty', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('specialty', id);
  }
}
