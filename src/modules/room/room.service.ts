import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { CreateRoomDto, UpdateRoomDto } from './dto/create-room.dto';
import { GetRoomDto } from './dto/get-room.dto';
import { RoomEntity } from './room.entity';

@Injectable()
export class RoomService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateRoomDto, UpdateRoomDto, GetRoomDto>
> {
  constructor(
    @InjectRepository(RoomEntity)
    readonly roomRepo: Repository<RoomEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'room', engine: crmService });
  }
}
