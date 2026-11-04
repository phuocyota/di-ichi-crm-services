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
  CreateUserAccountDto,
  UpdateUserAccountDto,
} from './dto/create-user-account.dto';
import { GetUserAccountDto } from './dto/get-user-account.dto';
import { UserAccountEntity } from './user-account.entity';

@Injectable()
export class UserAccountService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateUserAccountDto,
    UpdateUserAccountDto,
    GetUserAccountDto
  >
> {
  constructor(
    @InjectRepository(UserAccountEntity)
    readonly userAccountRepo: Repository<UserAccountEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'userAccount', engine: crmService });
  }
}
