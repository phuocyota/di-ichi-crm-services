import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { MessageJobEntity } from '../message-job/message-job.entity';
import { MessageDeliveryStatus } from './message-recipient.enum';

@Entity('message_recipient')
export class MessageRecipientEntity extends BranchScopedEntity {
  @Column({ name: 'message_job_id', type: 'uuid' })
  messageJobId!: string;

  @ManyToOne(() => MessageJobEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'message_job_id' })
  messageJob!: MessageJobEntity;

  @Column({ name: 'recipient_type', type: 'varchar' })
  recipientType!: string;

  @Column({ name: 'recipient_id', type: 'uuid' })
  recipientId!: string;

  @Column({ name: 'delivery_status', type: 'varchar' })
  deliveryStatus!: MessageDeliveryStatus;

  @Column({ name: 'delivered_at', type: 'timestamptz', nullable: true })
  deliveredAt?: Date | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage?: string | null;
}
