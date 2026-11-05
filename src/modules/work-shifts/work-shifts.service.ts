import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BranchEntity } from '../branch/branch.entity';
import { WorkspaceRecordEntity } from '../workspace/workspace-record.entity';
import { AuditLogEntity } from '../audit-log/audit-log.entity';
import { SaveWorkShiftsDto, WorkShiftDto } from './work-shifts.dto';

const kind = 'work-shifts';
const defaults = (branchId: string): WorkShiftDto[] => [
  { id: `${branchId}-morning`, name: 'Ca sáng', start: '07:30', end: '13:30' },
  { id: `${branchId}-evening`, name: 'Ca tối', start: '13:30', end: '20:00' },
];
type Snapshot = {
  branchId: string;
  revision: number;
  saved: boolean;
  shifts: WorkShiftDto[];
};

@Injectable()
export class WorkShiftsService {
  constructor(private readonly db: DataSource) {}
  private authorize(user: JwtPayload, branchId: string) {
    if (
      !isAdministrator(user.userType) ||
      !user.branchId ||
      user.branchId !== branchId
    )
      throw new ForbiddenException(
        'Chỉ quản trị viên của cơ sở được quản lý ca làm.',
      );
  }
  private async branch(manager: EntityManager, branchId: string, lock = false) {
    const branch = await manager.getRepository(BranchEntity).findOne({
      where: { id: branchId },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!branch) throw new NotFoundException('Cơ sở không tồn tại.');
  }
  private async read(manager: EntityManager, branchId: string) {
    return manager
      .getRepository(WorkspaceRecordEntity)
      .findOneBy({ kind, scopeBranchId: branchId });
  }
  private response(
    branchId: string,
    row: WorkspaceRecordEntity | null,
  ): Snapshot {
    if (!row)
      return {
        branchId,
        revision: 0,
        saved: false,
        shifts: defaults(branchId),
      };
    return {
      branchId,
      revision: row.content.revision as number,
      saved: true,
      shifts: row.content.shifts as WorkShiftDto[],
    };
  }
  async snapshot(user: JwtPayload, branchId: string) {
    this.authorize(user, branchId);
    await this.branch(this.db.manager, branchId);
    return this.response(branchId, await this.read(this.db.manager, branchId));
  }
  async configure(user: JwtPayload, branchId: string, dto: SaveWorkShiftsDto) {
    this.authorize(user, branchId);
    const ids = new Set<string>(),
      names = new Set<string>();
    const fixed = defaults(branchId);
    const shifts = dto.shifts.map((value) => {
      const name = value.name.trim();
      const key = name.toLocaleLowerCase('vi');
      const reserved = fixed.find((shift) => shift.id === value.id);
      if (!value.id.trim() || !name || ids.has(value.id) || names.has(key))
        throw new BadRequestException(
          'Mã hoặc tên ca làm bị trống hoặc trùng.',
        );
      if (
        !reserved &&
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          value.id,
        )
      )
        throw new BadRequestException('Mã ca bổ sung phải là UUID.');
      if (reserved && name !== reserved.name)
        throw new BadRequestException('Giữ nguyên tên Ca sáng và Ca tối.');
      if (value.start >= value.end)
        throw new BadRequestException(
          `${name}: giờ kết thúc phải sau giờ bắt đầu trong cùng ngày.`,
        );
      ids.add(value.id);
      names.add(key);
      return { id: value.id, name, start: value.start, end: value.end };
    });
    if (fixed.some((shift) => !ids.has(shift.id)))
      throw new BadRequestException('Cần cấu hình đủ Ca sáng và Ca tối.');
    return this.db.transaction(async (manager) => {
      // Serialize first creation and subsequent saves on the existing branch row.
      await this.branch(manager, branchId, true);
      const old = await this.read(manager, branchId);
      const before = this.response(branchId, old);
      if (dto.revision !== before.revision)
        throw new ConflictException(
          'Ca làm đã được cập nhật ở nơi khác. Tải lại dữ liệu trước khi lưu.',
        );
      if (before.shifts.some((shift) => !ids.has(shift.id)))
        throw new BadRequestException('Không thể bỏ ca đã lưu khỏi cấu hình.');
      const repository = manager.getRepository(WorkspaceRecordEntity);
      const row = await repository.save(
        repository.create({
          ...old,
          kind,
          scopeBranchId: branchId,
          name: 'Cấu hình ca làm',
          status: 'active',
          content: { revision: before.revision + 1, shifts },
          createdBy: old?.createdBy || user.userId,
          updatedBy: user.userId,
        }),
      );
      const after = this.response(branchId, row);
      await manager.getRepository(AuditLogEntity).save({
        scopeBranchId: branchId,
        actorUserId: user.userId,
        entityType: kind,
        entityId: row.id,
        action: 'configure',
        beforeData: { ...before },
        afterData: { ...after },
        createdBy: user.userId,
      });
      return after;
    });
  }
}
