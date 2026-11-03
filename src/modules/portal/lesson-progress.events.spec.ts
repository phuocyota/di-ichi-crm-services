import { EventEmitter } from 'node:events';
import { Client } from 'pg';
import { DataSource } from 'typeorm';
import {
  LessonProgressEvents,
  LESSON_PROGRESS_CHANNEL,
} from './lesson-progress.events';
jest.mock('pg', () => ({ Client: jest.fn() }));

describe('Lesson progress PostgreSQL listener', () => {
  let clients: (EventEmitter & {
    connect: jest.Mock;
    query: jest.Mock;
    end: jest.Mock;
  })[];
  const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  };
  beforeEach(() => {
    jest.useFakeTimers();
    clients = [];
    (Client as unknown as jest.Mock).mockImplementation(() => {
      const client = Object.assign(new EventEmitter(), {
        connect: jest.fn().mockResolvedValue(undefined),
        query: jest.fn().mockResolvedValue(undefined),
        end: jest.fn().mockResolvedValue(undefined),
      });
      clients.push(client);
      return client;
    });
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });
  const create = () =>
    new LessonProgressEvents({
      options: { type: 'postgres', host: 'test-only' },
    } as DataSource);
  it('uses a dedicated LISTEN connection and emits only valid invalidation IDs', async () => {
    const events = create();
    const changed = jest.fn();
    events.changes.subscribe(changed);
    events.onModuleInit();
    await flush();
    expect(clients[0].query).toHaveBeenCalledWith(
      `LISTEN ${LESSON_PROGRESS_CHANNEL}`,
    );
    expect(events.ready).toBe(true);
    clients[0].emit('notification', {
      channel: LESSON_PROGRESS_CHANNEL,
      payload: 'bad-json',
    });
    clients[0].emit('notification', {
      channel: LESSON_PROGRESS_CHANNEL,
      payload: JSON.stringify({ planId: 'invalid', ownerId: 'invalid' }),
    });
    expect(changed).not.toHaveBeenCalled();
    const change = {
      planId: '11111111-1111-4111-8111-111111111111',
      ownerId: '22222222-2222-4222-8222-222222222222',
    };
    clients[0].emit('notification', {
      channel: LESSON_PROGRESS_CHANNEL,
      payload: JSON.stringify(change),
    });
    expect(changed).toHaveBeenCalledWith(change);
    await events.onModuleDestroy();
    expect(clients[0].end).toHaveBeenCalled();
  });
  it('notifies clients of downtime, reconnects and stops retries on shutdown', async () => {
    const events = create();
    const availability = jest.fn();
    events.availability.subscribe(availability);
    events.onModuleInit();
    await flush();
    clients[0].emit('error', new Error('test connection lost'));
    expect(events.ready).toBe(false);
    expect(availability).toHaveBeenLastCalledWith(false);
    jest.advanceTimersByTime(1000);
    await flush();
    expect(clients).toHaveLength(2);
    expect(events.ready).toBe(true);
    expect(availability).toHaveBeenLastCalledWith(true);
    await events.onModuleDestroy();
    jest.advanceTimersByTime(30000);
    expect(clients).toHaveLength(2);
  });
});
