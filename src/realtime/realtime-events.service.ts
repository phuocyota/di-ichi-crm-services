import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { Client } from 'pg';
import { Subject } from 'rxjs';
import { BaseService } from 'src/common/sql/base.service';
import { DataSource } from 'typeorm';
import { BranchTransactionService } from '../common/branch-scope/branch-transaction.service';

export const LESSON_PROGRESS_CHANNEL = 'diichi_lesson_progress';
export const CLASSROOM_CHANGES_CHANNEL = 'diichi_classroom_changes';
export interface ClassroomChange {
  event:
    | 'classroom:started'
    | 'classroom:ended'
    | 'classroom:permission-changed'
    | 'classroom:participant-kicked'
    | 'classroom:admission-changed'
    | 'live-state:changed'
    | 'breakout:broadcast';
  scheduleId: string;
  [key: string]: unknown;
}
export const RESOURCE_CHANGES_CHANNEL = 'diichi_resource_changes';
export interface ResourceChange {
  resource: string;
  branchId: string;
  userId?: string;
}
export interface LessonProgressChange {
  planId: string;
  ownerId: string;
}

@Injectable()
export class RealtimeEvents
  extends BaseService
  implements OnModuleInit, OnModuleDestroy
{
  readonly classroom = new Subject<ClassroomChange>();
  readonly resources = new Subject<ResourceChange>();
  readonly changes = new Subject<LessonProgressChange>();
  readonly availability = new Subject<boolean>();
  ready = false;
  private readonly logger = new Logger(RealtimeEvents.name);
  private client: InstanceType<typeof Client> | undefined;
  private timer?: ReturnType<typeof setTimeout>;
  private stopped = false;
  private retryMs = 1000;
  constructor(
    private readonly db: DataSource,
    private readonly transactions: BranchTransactionService,
  ) {
    super();
  }

  async publishClassroom(change: ClassroomChange) {
    await this.transactions.notify(
      CLASSROOM_CHANGES_CHANNEL,
      JSON.stringify(change),
    );
  }
  onModuleInit() {
    void this.connect();
  }

  private async connect() {
    if (this.stopped || this.db.options.type !== 'postgres') return;
    const options = this.db.options;
    // Dedicated session: LISTEN must survive request transactions and pool release.
    const client = new Client({
      connectionString: options.url,
      host: options.host,
      port: options.port,
      user: options.username,
      password: options.password,
      database: options.database,
      ssl: options.ssl,
      ...options.extra,
      connectionTimeoutMillis: 10000,
      application_name: 'diichi-lesson-progress',
    });
    this.client = client;
    const failed = () => {
      if (this.client !== client) return;
      this.client = undefined;
      this.ready = false;
      this.availability.next(false);
      void client.end().catch(() => {});
      if (!this.stopped) {
        this.logger.warn(
          'Lesson progress listener disconnected; reconnecting.',
        );
        this.timer = setTimeout(() => {
          void this.connect();
        }, this.retryMs);
        this.timer.unref?.();
        this.retryMs = Math.min(this.retryMs * 2, 30000);
      }
    };
    client.on('error', failed);
    client.on('end', failed);
    client.on(
      'notification',
      (event: { channel: string; payload?: string }) => {
        if (!event.payload || this.stopped || this.client !== client) return;
        if (event.channel === CLASSROOM_CHANGES_CHANNEL) {
          try {
            const change = JSON.parse(event.payload) as ClassroomChange;
            if (
              isUUID(change.scheduleId) &&
              [
                'classroom:started',
                'classroom:ended',
                'classroom:permission-changed',
                'classroom:participant-kicked',
                'classroom:admission-changed',
                'live-state:changed',
                'breakout:broadcast',
              ].includes(change.event)
            )
              this.classroom.next(change);
          } catch {}
          return;
        }
        if (event.channel === RESOURCE_CHANGES_CHANNEL) {
          try {
            const change = JSON.parse(event.payload) as ResourceChange;
            if (
              isUUID(change.branchId) &&
              /^[a-z][a-z-]{0,63}$/.test(change.resource) &&
              (!change.userId || isUUID(change.userId))
            )
              this.resources.next(change);
          } catch {}
          return;
        }
        if (event.channel !== LESSON_PROGRESS_CHANNEL) return;
        try {
          const change = JSON.parse(event.payload) as LessonProgressChange;
          if (isUUID(change.planId) && isUUID(change.ownerId))
            this.changes.next(change);
        } catch {
          /* Ignore malformed messages; never carry student answers on the bus. */
        }
      },
    );
    try {
      await client.connect();
      await client.query(`LISTEN ${LESSON_PROGRESS_CHANNEL}`);
      await client.query(`LISTEN ${RESOURCE_CHANGES_CHANNEL}`);
      await client.query(`LISTEN ${CLASSROOM_CHANGES_CHANNEL}`);
      if (this.stopped || this.client !== client) {
        await client.end();
        return;
      }
      this.ready = true;
      this.retryMs = 1000;
      this.availability.next(true);
    } catch {
      failed();
    }
  }

  async onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    const client = this.client;
    this.client = undefined;
    await client?.end().catch(() => {});
    this.classroom.complete();
    this.resources.complete();
    this.changes.complete();
    this.availability.complete();
  }
}
