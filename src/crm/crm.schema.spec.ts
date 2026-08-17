import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { CRM_ENTITIES, CRM_ENTITY_MAP } from '../modules/entities';

describe('CRM synchronized schema', () => {
  let dataSource: DataSource;

  beforeAll(async () => {
    const database = newDb({ autoCreateForeignKeyIndices: true });
    database.public.registerFunction({
      name: 'current_database',
      implementation: () => 'di_ichi_crm_test',
    });
    database.public.registerFunction({
      name: 'version',
      implementation: () => 'PostgreSQL 16',
    });
    database.public.registerFunction({
      name: 'uuid_generate_v4',
      returns: 'uuid',
      impure: true,
      implementation: () => '00000000-0000-4000-8000-000000000001',
    });
    database.public.registerFunction({
      name: 'quote_ident',
      args: [DataType.text],
      returns: DataType.text,
      implementation: (value: string) => value,
    });
    database.public.registerFunction({
      name: 'obj_description',
      args: [DataType.regclass, DataType.text],
      returns: DataType.text,
      implementation: () => null,
    });
    dataSource = database.adapters.createTypeormDataSource({
      type: 'postgres',
      entities: CRM_ENTITIES,
      synchronize: true,
    }) as DataSource;
    await dataSource.initialize();
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  it('tạo đủ 50 bảng và toàn bộ foreign key', () => {
    expect(dataSource.entityMetadatas).toHaveLength(50);
    expect(
      dataSource.entityMetadatas.reduce(
        (total, metadata) => total + metadata.foreignKeys.length,
        0,
      ),
    ).toBe(80);
  });

  it('schema đã đồng bộ có thể lưu và đọc dữ liệu', async () => {
    await dataSource.getRepository(CRM_ENTITY_MAP.branch).save({
      code: 'CN-TEST',
      name: 'Cơ sở kiểm thử',
      status: 'active',
    });
    expect(await dataSource.getRepository(CRM_ENTITY_MAP.branch).count()).toBe(
      1,
    );
  });
});
