import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Client } from 'pg';
import { Subject } from 'rxjs';
import { DataSource } from 'typeorm';
import { isUUID } from 'class-validator';

export const LESSON_PROGRESS_CHANNEL = 'diichi_lesson_progress';
export interface LessonProgressChange {
  planId: string;
  ownerId: string;
}

@Injectable()
export class LessonProgressEvents implements OnModuleInit, OnModuleDestroy {
  readonly changes = new Subject<LessonProgressChange>();
  readonly availability = new Subject<boolean>();
  ready = false;
  private readonly logger = new Logger(LessonProgressEvents.name);
  private client: InstanceType<typeof Client> | undefined;
  private timer?: ReturnType<typeof setTimeout>;
  private stopped = false;
  private retryMs = 1000;
  constructor(private readonly db: DataSource) {}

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
        if (event.channel !== LESSON_PROGRESS_CHANNEL || !event.payload) return;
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
    this.changes.complete();
    this.availability.complete();
  }
}
