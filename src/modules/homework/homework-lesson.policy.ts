import { BadRequestException, Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { CrmService } from 'src/crm/crm.service';
import type {
  MutationContext,
  ResourceCleanup,
  ResourcePolicy,
} from 'src/crm/resource-policy';
import { HomeworkLessonEntity } from './homework-lesson.entity';
export async function requireManualHomework(
  manager: EntityManager,
  id: string,
) {
  if (
    await manager
      .getRepository(HomeworkLessonEntity)
      .existsBy({ homeworkId: id })
  )
    throw new BadRequestException(
      'Bài tập giáo án được chấm tự động và giữ nguyên lần giao',
    );
}
@Injectable()
export class HomeworkLessonPolicy implements ResourcePolicy, ResourceCleanup {
  constructor(crm: CrmService) {
    crm.registerPolicy('homework', this);
    crm.registerPolicy('homeworkSubmission', this);
    crm.registerCleanup(this);
  }
  async beforeUpdate(ctx: MutationContext) {
    if (ctx.definition.name === 'homework')
      await requireManualHomework(ctx.manager, ctx.id!);
  }
  async beforeSave(ctx: MutationContext) {
    if (ctx.definition.name === 'homeworkSubmission') {
      const id = ctx.data.homeworkId ?? ctx.record.homeworkId;
      if (typeof id === 'string') await requireManualHomework(ctx.manager, id);
    }
  }
  async beforeRemove(manager: EntityManager, resource: string, id: string) {
    if (resource === 'homework') await requireManualHomework(manager, id);
  }
}
