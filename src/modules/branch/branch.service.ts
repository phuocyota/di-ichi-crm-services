import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { BranchEntity } from './branch.entity';
import { CreateBranchDto, UpdateBranchDto } from './dto/create-branch.dto';
import { GetBranchDto } from './dto/get-branch.dto';

@Injectable()
export class BranchService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateBranchDto, UpdateBranchDto, GetBranchDto>
> {
  constructor(
    @InjectRepository(BranchEntity)
    readonly branchRepo: Repository<BranchEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'branch', engine: crmService });
  }
}
