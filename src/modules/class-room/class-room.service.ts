import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { ClassRoomEntity } from './class-room.entity';
import {
  CreateClassRoomDto,
  UpdateClassRoomDto,
} from './dto/create-class-room.dto';
import { GetClassRoomDto } from './dto/get-class-room.dto';

@Injectable()
export class ClassRoomService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateClassRoomDto, UpdateClassRoomDto, GetClassRoomDto>
> {
  constructor(
    @InjectRepository(ClassRoomEntity)
    readonly classRoomRepo: Repository<ClassRoomEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'classRoom', engine: crmService });
  }
}
