import { INestApplicationContext, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/postgres-adapter';
import { DataSource } from 'typeorm';
import { Server, ServerOptions } from 'socket.io';
import { Pool } from 'pg';

export class PostgresIoAdapter extends IoAdapter {
  private readonly pool: InstanceType<typeof Pool>;
  private readonly adapter: ReturnType<typeof createAdapter>;
  constructor(app: INestApplicationContext, db: DataSource) {
    super(app);
    if (db.options.type !== 'postgres')
      throw new Error('Socket cluster requires PostgreSQL');
    const opts = db.options;
    const logger = new Logger(PostgresIoAdapter.name);
    this.pool = new Pool({
      connectionString: opts.url,
      host: opts.host,
      port: opts.port,
      user: opts.username,
      password: opts.password,
      database: opts.database,
      ssl: opts.ssl,
      ...opts.extra,
      max: 3,
      application_name: 'diichi-socket-cluster',
    });
    this.pool.on('error', () =>
      logger.error('Socket cluster PostgreSQL connection failed'),
    );
    this.adapter = createAdapter(this.pool, {
      channelPrefix: 'diichi-socket',
      errorHandler: () => logger.error('Socket cluster broadcast failed'),
    });
  }
  createIOServer(port: number, options?: Partial<ServerOptions>): Server {
    const server = super.createIOServer(port, options) as Server;
    server.adapter(this.adapter);
    return server;
  }
  async dispose() {
    await super.dispose();
    await this.pool.end();
  }
}
