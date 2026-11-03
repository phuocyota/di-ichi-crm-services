import { MigrationInterface, QueryRunner } from 'typeorm';
export class AddSocketClusterAttachments1793750400000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    // Socket.IO's PostgreSQL adapter uses this only for binary/large board events.
    await q.query(
      'CREATE TABLE IF NOT EXISTS public.socket_io_attachments (id bigserial UNIQUE, created_at timestamptz DEFAULT NOW(), payload bytea)',
    );
    await q.query(
      'CREATE INDEX IF NOT EXISTS idx_socket_io_attachments_created ON public.socket_io_attachments(created_at)',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE IF EXISTS public.socket_io_attachments');
  }
}
