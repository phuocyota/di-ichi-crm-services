import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { AuthSessionEntity } from './auth-session.entity';
import {
  CreateAuthSessionDto,
  UpdateAuthSessionDto,
} from './dto/create-auth-session.dto';
import { GetAuthSessionDto } from './dto/get-auth-session.dto';

@Injectable()
export class AuthSessionService {
  constructor(
    @InjectRepository(AuthSessionEntity)
    readonly authSessionRepo: Repository<AuthSessionEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateAuthSessionDto, user: JwtPayload) {
    return this.crmService.create('authSession', { ...dto }, user);
  }

  findAll(query: GetAuthSessionDto) {
    return this.crmService.findAll('authSession', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('authSession', id);
  }

  update(id: string, dto: UpdateAuthSessionDto, user: JwtPayload) {
    return this.crmService.update('authSession', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('authSession', id);
  }
}
