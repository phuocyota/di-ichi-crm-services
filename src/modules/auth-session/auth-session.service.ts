import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { AuthSessionEntity } from './auth-session.entity';
import {
  CreateAuthSessionDto,
  UpdateAuthSessionDto,
} from './dto/create-auth-session.dto';
import { GetAuthSessionDto } from './dto/get-auth-session.dto';

@Injectable()
export class AuthSessionService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateAuthSessionDto,
    UpdateAuthSessionDto,
    GetAuthSessionDto
  >
> {
  constructor(
    @InjectRepository(AuthSessionEntity)
    readonly authSessionRepo: Repository<AuthSessionEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'authSession', engine: crmService });
  }
}
