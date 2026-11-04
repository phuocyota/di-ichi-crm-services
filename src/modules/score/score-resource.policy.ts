import { BadRequestException, Injectable } from '@nestjs/common';
import { CrmService } from 'src/crm/crm.service';
import type { MutationContext, ResourcePolicy } from 'src/crm/resource-policy';
@Injectable()
export class ScoreResourcePolicy implements ResourcePolicy {
  constructor(crm: CrmService) {
    crm.registerPolicy('score', this);
  }
  beforeSave({ data, record }: MutationContext) {
    const score = data.score ?? record.score,
      max = data.maxScore ?? record.maxScore;
    if (score !== undefined && max !== undefined && Number(score) > Number(max))
      throw new BadRequestException('score không được lớn hơn maxScore');
  }
}
