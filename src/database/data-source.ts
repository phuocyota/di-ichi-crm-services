import 'dotenv/config';
import { DataSource } from 'typeorm';
import { CRM_ENTITIES } from '../modules/entities';

export const dataSourceOptions = {
  type: 'postgres' as const,
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_DATABASE ?? 'di_ichi_crm',
  entities: CRM_ENTITIES,
  migrations: [`${__dirname}/migrations/*{.ts,.js}`],
  synchronize: false,
};

// Migration CLI must not synchronize before pending data migrations run.
// Application startup must not drop migration-owned security columns/policies.
export default new DataSource({ ...dataSourceOptions, synchronize: false });
