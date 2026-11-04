import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import {
  CreateUserRoleDto,
  UpdateUserRoleDto,
} from './dto/create-user-role.dto';
import { GetUserRoleDto } from './dto/get-user-role.dto';
import { UserRoleEntity } from './user-role.entity';

@Injectable()
export class UserRoleService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateUserRoleDto, UpdateUserRoleDto, GetUserRoleDto>
> {
  constructor(
    @InjectRepository(UserRoleEntity)
    readonly userRoleRepo: Repository<UserRoleEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'userRole', engine: crmService });
  }
}
