import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ClassRoomEntity } from './class-room.entity';
import {
  CreateClassRoomDto,
  UpdateClassRoomDto,
} from './dto/create-class-room.dto';
import { GetClassRoomDto } from './dto/get-class-room.dto';

@Injectable()
export class ClassRoomService {
  constructor(
    @InjectRepository(ClassRoomEntity)
    readonly classRoomRepo: Repository<ClassRoomEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateClassRoomDto, user: JwtPayload) {
    return this.crmService.create('classRoom', { ...dto }, user);
  }

  findAll(query: GetClassRoomDto) {
    return this.crmService.findAll('classRoom', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('classRoom', id);
  }

  update(id: string, dto: UpdateClassRoomDto, user: JwtPayload) {
    return this.crmService.update('classRoom', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('classRoom', id);
  }
}
