import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
  TableIndex,
  TableUnique,
} from 'typeorm';
import { CRM_RESOURCES } from '../../modules/resource-definitions';

export class InitialCrmSchema1760000000000 implements MigrationInterface {
  name = 'InitialCrmSchema1760000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    for (const resource of CRM_RESOURCES) {
      if (await queryRunner.hasTable(resource.table)) continue;
      await queryRunner.createTable(
        new Table({
          name: resource.table,
          columns: [
            {
              name: 'id',
              type: 'uuid',
              isPrimary: true,
              isGenerated: true,
              generationStrategy: 'uuid',
              default: 'uuid_generate_v4()',
            },
            {
              name: 'created_at',
              type: 'timestamptz',
              default: 'CURRENT_TIMESTAMP',
            },
            {
              name: 'updated_at',
              type: 'timestamptz',
              default: 'CURRENT_TIMESTAMP',
            },
            {
              name: 'created_by',
              type: 'uuid',
              isNullable: true,
            },
            { name: 'updated_by', type: 'uuid', isNullable: true },
            ...resource.columns
              .filter(
                (column) =>
                  ![
                    'id',
                    'createdAt',
                    'updatedAt',
                    'createdBy',
                    'updatedBy',
                  ].includes(column.property),
              )
              .map(
                (column) =>
                  new TableColumn({
                    name: column.column,
                    type: column.type,
                    isNullable: column.nullable ?? false,
                    isUnique: column.unique,
                    default:
                      column.default === undefined
                        ? undefined
                        : typeof column.default === 'string'
                          ? `'${column.default}'`
                          : String(column.default),
                    precision: column.precision,
                    scale: column.scale,
                    enum: column.values,
                    enumName: column.databaseEnumName,
                  }),
              ),
          ],
        }),
      );
    }

    const map = new Map(
      CRM_RESOURCES.map((resource) => [resource.name, resource]),
    );
    for (const resource of CRM_RESOURCES) {
      for (const column of resource.columns.filter((item) => item.target)) {
        const target = map.get(column.target!);
        if (!target) continue;
        const table = await queryRunner.getTable(resource.table);
        const exists = table?.foreignKeys.some(
          (foreignKey) =>
            foreignKey.columnNames.join(',') === column.column &&
            foreignKey.referencedTableName === target.table,
        );
        if (!exists) {
          await queryRunner.createForeignKey(
            resource.table,
            new TableForeignKey({
              name: `fk_${resource.table}_${column.column}`,
              columnNames: [column.column],
              referencedTableName: target.table,
              referencedColumnNames: ['id'],
              onDelete: 'CASCADE',
            }),
          );
        }
      }
      for (const [index, unique] of (resource.uniques ?? []).entries()) {
        const columnNames = unique.columns.map((property) =>
          this.columnName(resource.name, property),
        );
        if (unique.where) {
          const table = await queryRunner.getTable(resource.table);
          if (
            !table?.indices.some(
              (item) => item.name === `uq_${resource.table}_partial_${index}`,
            )
          ) {
            await queryRunner.createIndex(
              resource.table,
              new TableIndex({
                name: `uq_${resource.table}_partial_${index}`,
                columnNames,
                isUnique: true,
                where: unique.where,
              }),
            );
          }
        } else {
          const table = await queryRunner.getTable(resource.table);
          const signature = [...columnNames].sort().join(',');
          const exists = table?.uniques.some(
            (item) => [...item.columnNames].sort().join(',') === signature,
          );
          if (!exists) {
            await queryRunner.createUniqueConstraint(
              resource.table,
              new TableUnique({
                name: `uq_${resource.table}_${index}`,
                columnNames,
              }),
            );
          }
        }
      }
      for (const [index, definition] of (resource.indexes ?? []).entries()) {
        const name = `idx_${resource.table}_${index}`;
        const table = await queryRunner.getTable(resource.table);
        if (!table?.indices.some((item) => item.name === name)) {
          await queryRunner.createIndex(
            resource.table,
            new TableIndex({
              name,
              columnNames: definition.columns.map((property) =>
                this.columnName(resource.name, property),
              ),
            }),
          );
        }
      }
    }
    await this.seedPermissions(queryRunner);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const resource of CRM_RESOURCES) {
      const table = await queryRunner.getTable(resource.table);
      if (table?.foreignKeys.length) {
        await queryRunner.dropForeignKeys(resource.table, table.foreignKeys);
      }
    }
    for (const resource of [...CRM_RESOURCES].reverse()) {
      if (await queryRunner.hasTable(resource.table)) {
        await queryRunner.dropTable(resource.table, true, true, true);
      }
    }
  }

  private columnName(resourceName: string, property: string) {
    const resource = CRM_RESOURCES.find((item) => item.name === resourceName)!;
    return (
      resource.columns.find((column) => column.property === property)?.column ??
      { createdAt: 'created_at', updatedAt: 'updated_at' }[property] ??
      property
    );
  }

  private async seedPermissions(queryRunner: QueryRunner) {
    const roles = (await queryRunner.query(
      `INSERT INTO "role" (code, name)
       VALUES ('super_admin', 'Quản trị toàn hệ thống')
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
    )) as Array<{ id: string }>;
    const roleId = roles[0]?.id;
    if (!roleId) return;

    for (const resource of CRM_RESOURCES) {
      for (const action of ['read', 'create', 'update', 'delete']) {
        const code = `${resource.name}.${action}`;
        const permissions = (await queryRunner.query(
          `INSERT INTO permission (code, name)
           VALUES ($1, $2)
           ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
           RETURNING id`,
          [code, `${action} ${resource.label}`],
        )) as Array<{ id: string }>;
        await queryRunner.query(
          `INSERT INTO role_permission (role_id, permission_id)
           VALUES ($1, $2)
           ON CONFLICT (role_id, permission_id) DO NOTHING`,
          [roleId, permissions[0].id],
        );
      }
    }
  }
}
