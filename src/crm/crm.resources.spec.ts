import { CRM_RESOURCES } from './crm.resources';
import { CRM_ENTITIES } from '../modules/entities';
import { CRM_MODULES } from '../modules/modules';

describe('CRM resource registry', () => {
  it('khai báo đủ resource CRUD và entity schema', () => {
    expect(CRM_RESOURCES).toHaveLength(50);
    expect(CRM_ENTITIES).toHaveLength(56);
    expect(CRM_MODULES).toHaveLength(50);
    expect(new Set(CRM_RESOURCES.map((item) => item.route)).size).toBe(50);
    expect(new Set(CRM_RESOURCES.map((item) => item.table)).size).toBe(50);
  });

  it('mỗi module đăng ký đúng một controller CRUD riêng', () => {
    const controllers = CRM_MODULES.flatMap(
      (module) =>
        (Reflect.getMetadata('controllers', module) as
          Array<unknown> | undefined) ?? [],
    );
    expect(controllers).toHaveLength(50);
  });

  it('mọi khóa ngoại đều trỏ đến resource tồn tại', () => {
    const resources = new Set(CRM_RESOURCES.map((item) => item.name));
    const targets = CRM_RESOURCES.flatMap((resource) =>
      resource.columns.flatMap((column) => column.target ?? []),
    );
    expect(targets.every((target) => resources.has(target))).toBe(true);
  });

  it('không khai báo trùng property hoặc tên cột trong cùng bảng', () => {
    for (const resource of CRM_RESOURCES) {
      const properties = resource.columns.map((column) => column.property);
      const columns = resource.columns.map((column) => column.column);
      expect(new Set(properties).size).toBe(properties.length);
      expect(new Set(columns).size).toBe(columns.length);
    }
  });
});
