import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { ScheduleEntity } from '../schedule/schedule.entity';
import type {
  LiveActivity,
  LiveBreakout,
  LiveSettings,
} from './classroom-live-state.logic';

/**
 * Trạng thái công cụ lớp học trực tuyến (đồng hồ, xúc xắc, vòng quay, chia nhóm) theo buổi học.
 * Một dòng cho mỗi buổi; `sessionKey` gắn trạng thái với phiên LiveKit hiện hành để phiên mới bắt đầu sạch.
 */
@Entity('classroom_live_state')
@Unique('uq_classroom_live_state_schedule', ['scheduleId'])
export class ClassroomLiveStateEntity extends BranchScopedEntity {
  @Column({ name: 'schedule_id', type: 'uuid' })
  scheduleId!: string;

  @ManyToOne(() => ScheduleEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'schedule_id' })
  schedule!: ScheduleEntity;

  @Column({ name: 'session_key', type: 'varchar', length: 200, default: '' })
  sessionKey!: string;

  @Column({ name: 'settings', type: 'jsonb', default: () => "'{}'" })
  settings!: Partial<LiveSettings>;

  @Column({ name: 'activity', type: 'jsonb', nullable: true })
  activity!: LiveActivity | null;

  @Column({ name: 'breakout', type: 'jsonb', nullable: true })
  breakout!: LiveBreakout | null;

  @Column({ name: 'version', type: 'integer', default: 0 })
  version!: number;
}
