import { isAdministrator } from 'src/common/branch-scope/administrator';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { BranchEntity } from '../branch/branch.entity';
import { WorkspaceRecordEntity } from '../workspace/workspace-record.entity';
import { OnlineClassroomSettingsDto } from './dto/online-session.dto';
import { onlineFlag, ONLINE_CLASSROOM_FLAGS } from './online-classroom-flags';
const kind = 'online-classroom-settings';
const defaults = {
  attendanceMinRatio: 0.5,
  attendanceLateGraceMinutes: 10,
  attendanceAutoApply: false,
};
@Injectable()
export class OnlineClassroomSettingsService extends BaseService {
  constructor(private readonly db: DataSource) {
    super();
  }
  private branch(user: JwtPayload) {
    if (!isAdministrator(user.userType) || !user.branchId)
      throw new ForbiddenException(
        'Chỉ Admin có chi nhánh được quản lý cấu hình',
      );
    return user.branchId;
  }
  async getSettings(user: JwtPayload) {
    const branchId = this.branch(user);
    const row = await this.db
      .getRepository(WorkspaceRecordEntity)
      .findOneBy({ kind, scopeBranchId: branchId });
    const config = { ...defaults, ...(row?.content ?? {}) };
    return {
      ...config,
      attendanceAutoApplyEffective:
        onlineFlag('ONLINE_ATTENDANCE_AUTO_APPLY') &&
        config.attendanceAutoApply === true,
      features: Object.fromEntries(
        ONLINE_CLASSROOM_FLAGS.map((name) => [name, onlineFlag(name)]),
      ),
    };
  }
  async putSettings(dto: OnlineClassroomSettingsDto, user: JwtPayload) {
    const branchId = this.branch(user);
    await this.db.transaction(async (m) => {
      await m.getRepository(BranchEntity).findOneOrFail({
        where: { id: branchId },
        lock: { mode: 'pessimistic_write' },
      });
      const repo = m.getRepository(WorkspaceRecordEntity);
      const row =
        (await repo.findOneBy({ kind, scopeBranchId: branchId })) ??
        repo.create({
          kind,
          name: 'Cấu hình lớp học online',
          scopeBranchId: branchId,
          createdBy: user.userId,
        });
      row.content = { ...dto };
      row.updatedBy = user.userId;
      await repo.save(row);
    });
    return this.getSettings(user);
  }
}
