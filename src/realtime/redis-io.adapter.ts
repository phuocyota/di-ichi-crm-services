import { INestApplicationContext, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { Server, ServerOptions } from 'socket.io';

const CONNECT_TIMEOUT_MS = 10000;
// Redis Adapter 8.x không await các lệnh này; bắt lỗi để mất kết nối không làm crash worker.
const ADAPTER_COMMANDS = new Set([
  'publish',
  'subscribe',
  'pSubscribe',
  'unsubscribe',
  'pUnsubscribe',
]);

type RedisClient = ReturnType<typeof createClient>;

export function observeAdapterClient<T extends object>(
  client: T,
  onFailure: () => void,
): T {
  return new Proxy(client, {
    get(target, property) {
      const value: unknown = Reflect.get(target, property, target);
      if (typeof value !== 'function') return value;
      const fn = value as (...args: unknown[]) => unknown;
      if (typeof property !== 'string' || !ADAPTER_COMMANDS.has(property))
        return fn.bind(target) as unknown;
      return (...args: unknown[]) => {
        try {
          return Promise.resolve(fn.apply(target, args)).catch(() =>
            onFailure(),
          );
        } catch {
          onFailure();
          return Promise.resolve();
        }
      };
    },
  });
}

export class RedisIoAdapter extends IoAdapter {
  private readonly logger = new Logger(RedisIoAdapter.name);
  private readonly pub: RedisClient;
  private readonly sub: RedisClient;
  private adapter?: ReturnType<typeof createAdapter>;
  private stopping = false;

  constructor(app: INestApplicationContext, url: string) {
    super(app);
    this.pub = createClient({
      url,
      disableOfflineQueue: true,
      socket: {
        connectTimeout: 5000,
        reconnectStrategy: (retries: number) =>
          Math.min(100 * (retries + 1), 3000),
      },
    });
    this.sub = this.pub.duplicate();
    for (const [name, client] of [
      ['pub', this.pub],
      ['sub', this.sub],
    ] as const) {
      // Mỗi lần mất kết nối chỉ log một lần; không log URL hoặc message gốc vì có thể chứa mật khẩu Redis.
      let reported = false;
      client.on('error', (error: NodeJS.ErrnoException) => {
        if (this.stopping || reported) return;
        reported = true;
        this.logger.error(
          `Socket cluster Redis ${name} error: ${error.code ?? error.name}`,
        );
      });
      client.on('ready', () => {
        if (reported) this.logger.log(`Socket cluster Redis ${name} ready`);
        reported = false;
      });
    }
  }

  async connect() {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        Promise.all([this.pub.connect(), this.sub.connect()]),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('Socket cluster Redis connect timeout')),
            CONNECT_TIMEOUT_MS,
          );
        }),
      ]);
    } catch (error) {
      this.destroy();
      throw error;
    } finally {
      clearTimeout(timer);
    }
    const failure = () => {
      if (!this.stopping)
        this.logger.error('Socket cluster Redis broadcast failed');
    };
    this.adapter = createAdapter(
      observeAdapterClient(this.pub, failure),
      observeAdapterClient(this.sub, failure),
      { key: 'diichi-socket', requestsTimeout: 3000 },
    );
  }

  createIOServer(port: number, options?: Partial<ServerOptions>): Server {
    if (!this.adapter)
      throw new Error('RedisIoAdapter.connect() must run before use');
    const server = super.createIOServer(port, options) as Server;
    server.adapter(this.adapter);
    return server;
  }

  async dispose() {
    await super.dispose();
    this.destroy();
  }

  private destroy() {
    this.stopping = true;
    for (const client of [this.pub, this.sub])
      if (client.isOpen) client.destroy();
  }
}
