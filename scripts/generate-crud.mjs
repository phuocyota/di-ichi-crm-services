import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, '..');
const { CRM_RESOURCES } = require(resolve(root, 'src/modules/resource-definitions.ts'));
const outputRoot = resolve(root, 'src/modules');
const commonFields = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'createdBy',
  'updatedBy',
]);
const financeCalculated = new Set([
  'promotionAmount',
  'voucherAmount',
  'discountAmount',
  'scholarshipAmount',
  'payableAmount',
  'paidAmount',
  'refundedAmount',
  'debtAmount',
]);

const pascal = (value) =>
  value
    .replace(/(^|[-_])(\w)/g, (_, __, letter) => letter.toUpperCase())
    .replaceAll('-', '');
const routeByName = new Map(
  CRM_RESOURCES.map((item) => [item.name, item.route]),
);
const classByName = new Map(
  CRM_RESOURCES.map((item) => [item.name, `${pascal(item.name)}Entity`]),
);

const entityType = (column) => {
  if (column.type === 'enum') return column.enumName;
  if (['integer', 'bigint', 'decimal'].includes(column.type)) return 'number';
  if (column.type === 'boolean') return 'boolean';
  if (column.type === 'jsonb') return 'Record<string, unknown>';
  if (column.type === 'timestamptz') return 'Date';
  return 'string';
};

const dtoType = (column) => {
  if (column.type === 'enum') return column.enumName;
  if (['integer', 'bigint', 'decimal'].includes(column.type)) return 'number';
  if (column.type === 'boolean') return 'boolean';
  if (column.type === 'jsonb') return 'Record<string, unknown>';
  return 'string';
};

const literal = (value) => {
  if (typeof value === 'string') return `'${value.replaceAll("'", "\\'")}'`;
  return String(value);
};

const columnOptions = (column) => {
  const options = [`name: '${column.column}'`, `type: '${column.type}'`];
  if (column.type === 'enum') {
    options.push(`enum: ${column.enumName}`);
    options.push(`enumName: '${column.databaseEnumName}'`);
  }
  if (column.nullable) options.push('nullable: true');
  if (column.unique) options.push('unique: true');
  if (column.default !== undefined)
    options.push(`default: ${literal(column.default)}`);
  if (column.precision !== undefined)
    options.push(`precision: ${column.precision}`);
  if (column.scale !== undefined) options.push(`scale: ${column.scale}`);
  if (column.hidden) options.push('select: false');
  return `{ ${options.join(', ')} }`;
};

const relationName = (property) => {
  if (property === 'createdBy') return 'createdByUser';
  return property.endsWith('Id')
    ? property.slice(0, -2)
    : `${property}Relation`;
};

const validatorDecorators = (column, optional) => {
  const lines = [];
  if (optional) lines.push(column.nullable ? '  @Validator.IsOptional()' : '  @Validator.ValidateIf((_object: unknown, value: unknown) => value !== undefined)');
  if (column.type === 'enum')
    lines.push(`  @Validator.IsEnum(${column.enumName})`);
  else if (column.values)
    lines.push(`  @Validator.IsIn(${JSON.stringify(column.values)})`);
  if (column.type === 'enum') {
    // IsEnum validates both the runtime type and the allowed values.
  } else if (column.type === 'uuid') lines.push('  @Validator.IsUUID()');
  else if (column.type === 'integer')
    lines.push(
      '  @Transformer.Type(() => Number)',
      '  @Validator.IsInt()',
      '  @Validator.Min(0)',
    );
  else if (['bigint', 'decimal'].includes(column.type))
    lines.push(
      '  @Transformer.Type(() => Number)',
      '  @Validator.IsNumber()',
      '  @Validator.Min(0)',
    );
  else if (column.type === 'boolean')
    lines.push(
      "  @Transformer.Transform(({ value }: { value: unknown }): unknown => value === 'true' ? true : value === 'false' ? false : value)",
      '  @Validator.IsBoolean()',
    );
  else if (column.type === 'time')
    lines.push('  @Validator.IsString()', '  @Validator.Matches(/^([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?$/)');
  else if (['date', 'timestamptz'].includes(column.type))
    lines.push('  @Validator.IsDateString()');
  else if (column.type === 'jsonb') lines.push('  @Validator.IsObject()');
  else lines.push('  @Validator.IsString()');
  if (!optional) lines.push('  @Validator.IsNotEmpty()');
  return lines;
};

const apiDecorator = (column, optional, writeOnly = false) => {
  const options = [
    `description: 'Trường ${column.property}'`,
    `required: ${!optional}`,
  ];
  if (column.type === 'enum') options.push(`enum: ${column.enumName}`);
  else if (column.values)
    options.push(`enum: ${JSON.stringify(column.values)}`);
  if (writeOnly) options.push('writeOnly: true');
  return `  @ApiProperty({ ${options.join(', ')} })`;
};

const writableColumns = (resource) => {
  const columns = resource.columns.filter(
    (column) => !commonFields.has(column.property) && !column.hidden,
  );
  return resource.name === 'financeTransaction'
    ? columns.filter((column) => !financeCalculated.has(column.property))
    : columns;
};

for (const resource of CRM_RESOURCES) {
  const dir = resolve(outputRoot, resource.route);
  const dtoDir = resolve(dir, 'dto');
  mkdirSync(dtoDir, { recursive: true });
  const className = pascal(resource.name);
  const entityName = `${className}Entity`;
  const enumColumns = resource.columns.filter(
    (column) => column.type === 'enum',
  );
  const enumDeclarations = enumColumns
    .map(
      (column) =>
        `export enum ${column.enumName} {\n${column.values.map((value) => `  ${value.replace(/[^A-Za-z0-9_]/g, '_').toUpperCase()} = '${value}',`).join('\n')}\n}`,
    )
    .join('\n\n');
  const dtoEnumImport = enumColumns.length
    ? `import { ${enumColumns.map((column) => column.enumName).join(', ')} } from '../${resource.route}.entity';\n`
    : '';

  const targetImports = [
    ...new Set(
      resource.columns
        .filter((c) => c.target && c.target !== resource.name)
        .map((c) => c.target),
    ),
  ]
    .map(
      (target) =>
        `import { ${classByName.get(target)} } from '../${routeByName.get(target)}/${routeByName.get(target)}.entity';`,
    )
    .join('\n');
  const classDecorators = [];
  for (const [index, unique] of (resource.uniques ?? []).entries()) {
    if (unique.where)
      classDecorators.push(
        `@Index('uq_${resource.table}_partial_${index}', ${JSON.stringify(unique.columns)}, { unique: true, where: '${unique.where}' })`,
      );
    else
      classDecorators.push(
        `@Unique('uq_${resource.table}_${index}', ${JSON.stringify(unique.columns)})`,
      );
  }
  for (const [index, item] of (resource.indexes ?? []).entries()) {
    classDecorators.push(
      `@Index('idx_${resource.table}_${index}', ${JSON.stringify(item.columns)})`,
    );
  }
  const entityFields = [];
  for (const column of resource.columns) {
    if (!commonFields.has(column.property)) {
      entityFields.push(
        `  @Column(${columnOptions(column)})\n  ${column.property}${column.nullable ? '?' : '!'}: ${entityType(column)}${column.nullable ? ' | null' : ''};`,
      );
    }
    if (column.target) {
      const targetClass = classByName.get(column.target);
      entityFields.push(
        `  @ManyToOne(() => ${targetClass}, { nullable: ${column.nullable ?? false}, onDelete: 'CASCADE' })\n  @JoinColumn({ name: '${column.column}' })\n  ${relationName(column.property)}${column.nullable ? '?' : '!'}: ${targetClass}${column.nullable ? ' | null' : ''};`,
      );
    }
  }
  const typeOrmImports = new Set(['Column', 'Entity']);
  if (classDecorators.some((line) => line.startsWith('@Index'))) {
    typeOrmImports.add('Index');
  }
  if (classDecorators.some((line) => line.startsWith('@Unique'))) {
    typeOrmImports.add('Unique');
  }
  if (resource.columns.some((column) => column.target)) {
    typeOrmImports.add('JoinColumn');
    typeOrmImports.add('ManyToOne');
  }
  writeFileSync(
    resolve(dir, `${resource.route}.entity.ts`),
    `import { ${[...typeOrmImports].join(', ')} } from 'typeorm';\nimport { BaseEntity } from 'src/common/sql/base.entity';\n${targetImports}\n\n${enumDeclarations}${enumDeclarations ? '\n\n' : ''}@Entity('${resource.table}')\n${classDecorators.join('\n')}\nexport class ${entityName} extends BaseEntity {\n${entityFields.join('\n\n')}\n}\n`,
  );

  const createColumns = writableColumns(resource);
  const createFields = [];
  for (const column of createColumns) {
    const optional = Boolean(column.nullable || column.default !== undefined);
    createFields.push(
      `${apiDecorator(column, optional)}\n${validatorDecorators(column, optional).join('\n')}\n  ${column.property}${optional ? '?' : '!'}: ${dtoType(column)};`,
    );
  }
  if (resource.name === 'userAccount') {
    const password = { property: 'password', type: 'varchar' };
    createFields.push(
      `${apiDecorator(password, false, true)}\n  @Validator.IsString()\n  @Validator.MinLength(8)\n  password!: string;`,
    );
  }
  if (resource.name === 'authSession') {
    const token = { property: 'refreshToken', type: 'varchar' };
    createFields.push(
      `${apiDecorator(token, false, true)}\n  @Validator.IsString()\n  @Validator.IsNotEmpty()\n  refreshToken!: string;`,
    );
  }
  writeFileSync(
    resolve(dtoDir, `create-${resource.route}.dto.ts`),
    `${createFields.some((field) => field.includes('@Transformer.')) ? "import * as Transformer from 'class-transformer';\n" : ''}import * as Validator from 'class-validator';\nimport { ApiProperty, PartialType } from '@nestjs/swagger';\n${dtoEnumImport}\nexport class Create${className}Dto {\n${createFields.join('\n\n')}\n}\n\nexport class Update${className}Dto extends PartialType(Create${className}Dto, { skipNullProperties: false }) {}\n`,
  );

  const responseFields = resource.columns
    .filter((column) => !column.hidden && !commonFields.has(column.property))
    .map(
      (column) =>
        `${apiDecorator(column, Boolean(column.nullable))}\n  ${column.property}${column.nullable ? '?' : '!'}: ${dtoType(column)}${column.nullable ? ' | null' : ''};`,
    );
  writeFileSync(
    resolve(dtoDir, `${resource.route}.dto.ts`),
    `import { ApiProperty } from '@nestjs/swagger';\nimport { BaseDto } from 'src/common/dto/base.dto';\nimport { PaginationResponseDto } from 'src/common/dto/pagination.dto';\n${dtoEnumImport}\nexport class ${className}ResponseDto extends BaseDto {\n${responseFields.join('\n\n')}\n}\n\nexport class ${className}ListResponseDto extends PaginationResponseDto<${className}ResponseDto> {\n  @ApiProperty({ description: 'Danh sách ${resource.label}', type: [${className}ResponseDto] })\n  declare data: ${className}ResponseDto[];\n}\n`,
  );

  const queryFields = resource.columns
    .filter(
      (column) => !column.hidden && !['jsonb', 'text'].includes(column.type),
    )
    .map((column) => {
      const decorators = validatorDecorators(column, true);
      return `  @ApiPropertyOptional({ description: 'Lọc theo trường ${column.property}' })\n${decorators.join('\n')}\n  ${column.property}?: ${dtoType(column)};`;
    });
  writeFileSync(
    resolve(dtoDir, `get-${resource.route}.dto.ts`),
    `${queryFields.some((field) => field.includes('@Transformer.')) ? "import * as Transformer from 'class-transformer';\n" : ''}import * as Validator from 'class-validator';\nimport { ApiPropertyOptional } from '@nestjs/swagger';\nimport { PaginationRequestDto } from 'src/common/dto/pagination.dto';\n${dtoEnumImport}\nexport class Get${className}Dto extends PaginationRequestDto {\n${queryFields.join('\n\n')}\n}\n`,
  );

  writeFileSync(
    resolve(dir, `${resource.route}.service.ts`),
    `import { Injectable } from '@nestjs/common';\nimport { InjectRepository } from '@nestjs/typeorm';\nimport { Repository } from 'typeorm';\nimport type { JwtPayload } from 'src/common/interface/jwt-payload.interface';\nimport { CrmService } from 'src/crm/crm.service';\nimport { ${entityName} } from './${resource.route}.entity';\nimport { Create${className}Dto, Update${className}Dto } from './dto/create-${resource.route}.dto';\nimport { Get${className}Dto } from './dto/get-${resource.route}.dto';\n\n@Injectable()\nexport class ${className}Service {\n  constructor(\n    @InjectRepository(${entityName})\n    readonly ${resource.name}Repo: Repository<${entityName}>,\n    private readonly crmService: CrmService,\n  ) {}\n\n  create(dto: Create${className}Dto, user: JwtPayload) {\n    return this.crmService.create('${resource.name}', { ...dto }, user);\n  }\n\n  findAll(query: Get${className}Dto) {\n    return this.crmService.findAll('${resource.name}', { ...query });\n  }\n\n  findOne(id: string) {\n    return this.crmService.findOne('${resource.name}', id);\n  }\n\n  update(id: string, dto: Update${className}Dto, user: JwtPayload) {\n    return this.crmService.update('${resource.name}', id, { ...dto }, user);\n  }\n\n  remove(id: string) {\n    return this.crmService.remove('${resource.name}', id);\n  }\n}\n`,
  );

  writeFileSync(
    resolve(dir, `${resource.route}.controller.ts`),
    `import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';\nimport { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';\nimport { User } from 'src/common/decorator/user.decorator';\nimport type { JwtPayload } from 'src/common/interface/jwt-payload.interface';\nimport { Permission } from 'src/modules/permission/permission.decorator';\nimport { ${className}Service } from './${resource.route}.service';\nimport { Create${className}Dto, Update${className}Dto } from './dto/create-${resource.route}.dto';\nimport { Get${className}Dto } from './dto/get-${resource.route}.dto';\nimport { ${className}ListResponseDto, ${className}ResponseDto } from './dto/${resource.route}.dto';\n\n@ApiTags('${resource.label}')\n@ApiBearerAuth('access-token')\n@Controller('${resource.route}')\nexport class ${className}Controller {\n  constructor(private readonly ${resource.name}Service: ${className}Service) {}\n\n  @Post()\n  @Permission('${resource.name}.create')\n  @ApiOperation({ summary: 'Tạo ${resource.label}' })\n  @ApiCreatedResponse({ type: ${className}ResponseDto })\n  create(@Body() dto: Create${className}Dto, @User() user: JwtPayload) {\n    return this.${resource.name}Service.create(dto, user);\n  }\n\n  @Get()\n  @Permission('${resource.name}.read')\n  @ApiOperation({ summary: 'Lấy danh sách ${resource.label}' })\n  @ApiOkResponse({ type: ${className}ListResponseDto })\n  findAll(@Query() query: Get${className}Dto) {\n    return this.${resource.name}Service.findAll(query);\n  }\n\n  @Get(':id')\n  @Permission('${resource.name}.read')\n  @ApiOperation({ summary: 'Lấy chi tiết ${resource.label}' })\n  @ApiOkResponse({ type: ${className}ResponseDto })\n  findOne(@Param('id', ParseUUIDPipe) id: string) {\n    return this.${resource.name}Service.findOne(id);\n  }\n\n  @Patch(':id')\n  @Permission('${resource.name}.update')\n  @ApiOperation({ summary: 'Cập nhật ${resource.label}' })\n  @ApiOkResponse({ type: ${className}ResponseDto })\n  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: Update${className}Dto, @User() user: JwtPayload) {\n    return this.${resource.name}Service.update(id, dto, user);\n  }\n\n  @Delete(':id')\n  @Permission('${resource.name}.delete')\n  @ApiOperation({ summary: 'Xóa ${resource.label}' })\n  @ApiOkResponse({ type: ${className}ResponseDto })\n  remove(@Param('id', ParseUUIDPipe) id: string) {\n    return this.${resource.name}Service.remove(id);\n  }\n}\n`,
  );

  writeFileSync(
    resolve(dir, `${resource.route}.module.ts`),
    `import { Module } from '@nestjs/common';\nimport { TypeOrmModule } from '@nestjs/typeorm';\nimport { ResourceOperationsModule } from 'src/modules/resource-operations.module';\nimport { ${className}Controller } from './${resource.route}.controller';\nimport { ${entityName} } from './${resource.route}.entity';\nimport { ${className}Service } from './${resource.route}.service';\n\n@Module({\n  imports: [TypeOrmModule.forFeature([${entityName}]), ResourceOperationsModule],\n  controllers: [${className}Controller],\n  providers: [${className}Service],\n  exports: [${className}Service],\n})\nexport class ${className}Module {}\n`,
  );
}

const entityImports = CRM_RESOURCES.map(
  (resource) =>
    `import { ${classByName.get(resource.name)} } from './${resource.route}/${resource.route}.entity';`,
).join('\n');
const moduleImports = CRM_RESOURCES.map(
  (resource) =>
    `import { ${pascal(resource.name)}Module } from './${resource.route}/${resource.route}.module';`,
).join('\n');
writeFileSync(
  resolve(outputRoot, 'entities.ts'),
  `${entityImports}\n\nexport const CRM_ENTITIES = [\n${CRM_RESOURCES.map((resource) => `  ${classByName.get(resource.name)},`).join('\n')}\n];\n\nexport const CRM_ENTITY_MAP = {\n${CRM_RESOURCES.map((resource) => `  ${resource.name}: ${classByName.get(resource.name)},`).join('\n')}\n} as const;\n`,
);
writeFileSync(
  resolve(outputRoot, 'modules.ts'),
  `${moduleImports}\n\nexport const CRM_MODULES = [\n${CRM_RESOURCES.map((resource) => `  ${pascal(resource.name)}Module,`).join('\n')}\n];\n`,
);

console.log(`Đã tạo ${CRM_RESOURCES.length} module CRUD tại ${outputRoot}`);
