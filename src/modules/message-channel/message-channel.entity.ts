import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { MessageJobEntity } from '../message-job/message-job.entity';

@Entity('message_channel')
export class MessageChannelEntity extends BranchScopedEntity {
  @Column({ name: 'message_job_id', type: 'uuid' })
  messageJobId!: string;

  @ManyToOne(() => MessageJobEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'message_job_id' })
  messageJob!: MessageJobEntity;

  @Column({ name: 'channel', type: 'varchar' })
  channel!: string;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;
}
