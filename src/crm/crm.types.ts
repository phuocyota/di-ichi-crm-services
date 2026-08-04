export type CrmColumnType =
  | 'varchar'
  | 'text'
  | 'integer'
  | 'bigint'
  | 'decimal'
  | 'boolean'
  | 'date'
  | 'time'
  | 'timestamptz'
  | 'jsonb'
  | 'uuid'
  | 'enum';

export interface CrmColumnDefinition {
  property: string;
  column: string;
  type: CrmColumnType;
  nullable?: boolean;
  unique?: boolean;
  default?: string | number | boolean;
  search?: boolean;
  hidden?: boolean;
  target?: string;
  precision?: number;
  scale?: number;
  values?: string[];
  enumName?: string;
  databaseEnumName?: string;
}

export interface CrmUniqueDefinition {
  columns: string[];
  where?: string;
}

export interface CrmIndexDefinition {
  columns: string[];
}

export interface CrmResourceDefinition {
  name: string;
  table: string;
  route: string;
  label: string;
  columns: CrmColumnDefinition[];
  uniques?: CrmUniqueDefinition[];
  indexes?: CrmIndexDefinition[];
}
