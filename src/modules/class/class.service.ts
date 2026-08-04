import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ClassEntity } from './class.entity';
import { CreateClassDto, UpdateClassDto } from './dto/create-class.dto';
import { GetClassDto } from './dto/get-class.dto';

@Injectable()
export class ClassService {
  constructor(
    @InjectRepository(ClassEntity)
    readonly classRepo: Repository<ClassEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateClassDto, user: JwtPayload) {
    return this.crmService.create('class', { ...dto }, user);
  }

  findAll(query: GetClassDto) {
    return this.crmService.findAll('class', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('class', id);
  }

  update(id: string, dto: UpdateClassDto, user: JwtPayload) {
    return this.crmService.update('class', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('class', id);
  }
}
