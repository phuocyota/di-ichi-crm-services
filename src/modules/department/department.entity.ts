import { Column, Entity } from 'typeorm';
import { BaseEntity } from 'src/common/sql/base.entity';

/**
 * Phòng ban là danh mục dùng chung cho mọi chi nhánh, không thuộc chi nhánh nào.
 * Cột `scope_branch_id` vẫn còn trong DB cho cơ chế RLS chung nhưng luôn NULL
 * (CHECK `ck_department_global`, migration MakeDepartmentGlobal), nên entity không ánh xạ cột này.
 */
@Entity('department')
export class DepartmentEntity extends BaseEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;
}
