import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { RoomEntity } from './room.entity';
import { CreateRoomDto, UpdateRoomDto } from './dto/create-room.dto';
import { GetRoomDto } from './dto/get-room.dto';

@Injectable()
export class RoomService {
  constructor(
    @InjectRepository(RoomEntity)
    readonly roomRepo: Repository<RoomEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateRoomDto, user: JwtPayload) {
    return this.crmService.create('room', { ...dto }, user);
  }

  findAll(query: GetRoomDto) {
    return this.crmService.findAll('room', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('room', id);
  }

  update(id: string, dto: UpdateRoomDto, user: JwtPayload) {
    return this.crmService.update('room', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('room', id);
  }
}
