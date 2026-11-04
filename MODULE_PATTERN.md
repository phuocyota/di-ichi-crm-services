# Module Pattern Template

Tài liệu mô tả pattern chuẩn để tạo các module CRUD trong dự án NestJS này.  
Lấy `question-bank` làm mẫu tham khảo.

---

## BaseService bắt buộc

Tất cả class service, bao gồm hạ tầng, kế thừa `BaseService` tại
`src/common/sql/base.service.ts`. Service quản lý resource cấu hình engine trong
constructor để kế thừa CRUD; chỉ override method có nghiệp vụ riêng.

```ts
export class CourseService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateCourseDto, UpdateCourseDto, GetCourseDto>
> {
  constructor(crmService: CrmService) {
    super({resource: 'course', engine: crmService});
  }
}
```

`BaseService` cung cấp create/findAll/findOne/update/remove, các alias delete/hardDelete,
findById/findByIds và runInTransaction. Method kế thừa của resource vẫn chạy qua
CrmService để giữ policy, audit và transaction. Service mới có thể truyền
`Repository<TEntity>` trực tiếp khi không dùng resource engine. Callback transaction
nhận đúng `EntityManager`; mọi query trong giao dịch phải dùng manager đó.

Service hạ tầng gọi `super()` và vẫn kế thừa contract CRUD. Method chưa có binding
báo 501 rõ ràng; không tự gán một bảng hoặc tự mở endpoint. Service chuyên biệt có thể
override chữ ký CRUD theo nghiệp vụ. Generator và test kiến trúc giữ quy ước kế thừa.

## Ranh giới nghiệp vụ và CRUD dùng chung

- `src/crm`: CRUD engine và lifecycle contract `ResourcePolicy`.
- Kiểu/format/required/nullability nằm trong DTO bằng `class-validator`; không viết
  validator từng field bằng regex/type checks trong CRUD engine.
- HTTP input validate một lần qua DTO + global `ValidationPipe` trong `main.ts`.
  CRUD engine không đăng ký DTO registry hoặc gọi validation pipeline lần nữa.
  Job/import kiểm tra input tại entry point của chính nó trước khi gọi service.
- Update DTO dùng `PartialType(..., {skipNullProperties:false})`; chỉ nullable
  field dùng `IsOptional`, default không nullable dùng `ValidateIf` bỏ qua undefined.
- `src/modules/<resource>`: DTO, entity, API và toàn bộ nghiệp vụ riêng của resource.
- `src/modules/resource-operations.module.ts`: composition root; cấu hình metadata/entity
  cho `CrmModule.register()` và đăng ký các policy nghiệp vụ qua Nest providers.
- Module CRUD import `ResourceOperationsModule` để sử dụng engine đã được cấu hình.
- Rule riêng dùng `prepareInput`, `beforeCreate`, `beforeUpdate`, `beforeSave`,
  `afterCreate`, `afterMutation`; không thêm `if (resourceName === ...)` vào engine.
- Hash/chuẩn hóa đầu vào đặt ở `prepareInput`; các hook kiểm tra/ghi DB dùng
  `context.manager` để giữ transaction và branch context của request.
- Luồng nhiều bước như chuyển lịch dự kiến đặt ở service của module tương ứng.

## Ghi dữ liệu không dùng trigger

- Branch/reference guards chạy qua TypeORM subscribers của DataSource ứng dụng.
- Không tắt listeners hoặc ghi raw SQL cho business mutations; SQL trực tiếp chỉ
  chịu RLS/FK/CHECK/UNIQUE, không chạy các invariant trong application code.
- Job/CLI có ghi dữ liệu phải khởi tạo các module/subscriber tương ứng như ứng dụng.
- Với báo cáo ca: mở transaction, lock/load entity rồi `save`/`remove`; header và
  revision dùng cùng timestamp, cùng outer transaction. Subscriber kiểm consistency
  trước outer commit và rollback cả giao dịch nếu không khớp.

## 📁 Cấu trúc thư mục

```
src/
└── {module-name}/
    ├── {module-name}.controller.ts
    ├── {module-name}.entity.ts
    ├── {module-name}.module.ts
    ├── {module-name}.service.ts
    └── dto/
        ├── create-{module-name}.dto.ts
        └── {module-name}.dto.ts
```

---

## 1. Entity (`{module-name}.entity.ts`)

```typescript
import { Entity, Column, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { BaseEntity } from 'src/common/sql/base.entity';

@Entity('{table_name}')
export class {ModuleName}Entity extends BaseEntity {
  @Column({ name: 'column_name', type: 'varchar', nullable: false })
  fieldName: string;

  // Foreign key - lưu ID
  @Column({ name: 'related_id', type: 'uuid' })
  relatedId: string;

  // Relation với entity khác
  @ManyToOne(() => RelatedEntity, (related) => related.items)
  @JoinColumn({ name: 'related_id' })
  related: RelatedEntity;
}
```

**Quy tắc:**

- Extends `BaseEntity` (có sẵn `id`, `createdAt`, `updatedAt`)
- Column name dùng `snake_case`, field name dùng `camelCase`
- Relation: dùng `@ManyToOne`, `@OneToMany`, `@JoinColumn`

---

## 2. DTOs

### 2.1. Create & Update DTO (`dto/create-{module-name}.dto.ts`)

```typescript
import { IsNotEmpty, IsString, IsUUID, IsOptional } from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class Create{ModuleName}Dto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    description: 'Mô tả field bằng tiếng Việt',
    example: 'Giá trị mẫu',
  })
  fieldName!: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    description: 'ID của entity liên quan',
    example: '2233abe3-1961-4af5-a482-542f1227d844',
  })
  relatedId!: string;
}

export class Update{ModuleName}Dto extends PartialType(Create{ModuleName}Dto) {}
```

**Quy tắc:**

- Sử dụng `class-validator` decorators: `@IsString()`, `@IsNotEmpty()`, `@IsUUID()`, `@IsOptional()`
- Sử dụng `@ApiProperty` với `description` (tiếng Việt) và `example`
- Field dùng `!` để khẳng định non-null
- `UpdateDto` extends `PartialType(CreateDto)` - tất cả fields trở thành optional

### 2.2. Response DTO (`dto/{module-name}.dto.ts`)

```typescript
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class {ModuleName}ResponseDto extends BaseDto {
  @ApiProperty({
    description: 'Mô tả field',
    example: 'Giá trị mẫu',
  })
  fieldName!: string;

  @ApiProperty({
    description: 'ID của entity liên quan',
    example: '2233abe3-1961-4af5-a482-542f1227d844',
    required: false,
  })
  relatedId?: string;
}

export class {ModuleName}ListResponseDto extends PaginationResponseDto<{ModuleName}ResponseDto> {
  @ApiProperty({
    description: 'Danh sách {module-name}',
    type: [{ModuleName}ResponseDto],
  })
  declare data: {ModuleName}ResponseDto[];
}
```

**Quy tắc:**

- `ResponseDto` extends `BaseDto`
- `ListResponseDto` extends `PaginationResponseDto<ResponseDto>`
- Dùng `declare` cho field `data` để override type

---

## 3. Service (`{module-name}.service.ts`)

```typescript
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseService, CrudPage, ResourceCrudArguments } from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { {ModuleName}Entity } from './{module-name}.entity';
import { Create{ModuleName}Dto, Update{ModuleName}Dto } from './dto/create-{module-name}.dto';
import { Get{ModuleName}Dto } from './dto/get-{module-name}.dto';

@Injectable()
export class {ModuleName}Service extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<Create{ModuleName}Dto, Update{ModuleName}Dto, Get{ModuleName}Dto>
> {
  constructor(
    @InjectRepository({ModuleName}Entity)
    readonly {moduleName}Repo: Repository<{ModuleName}Entity>,
    crmService: CrmService,
  ) {
    super({resource:'{resourceName}',engine:crmService});
  }
}
```

CRUD được kế thừa; không chép lại các method chỉ gọi CrmService. Override khi có
nghiệp vụ riêng, gọi `super.create/findAll/findOne/update/remove` để giữ pipeline.
Kiểu/format đầu vào đặt ở DTO. Object authorization và rule nghiệp vụ đặt trong
service/policy tương ứng. Mọi query của transaction phải dùng callback manager.

---

## 4. Controller (`{module-name}.controller.ts`)

```typescript
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiQuery,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { {ModuleName}Service } from './{module-name}.service';
import { Create{ModuleName}Dto, Update{ModuleName}Dto } from './dto/create-{module-name}.dto';
import { {ModuleName}ResponseDto, {ModuleName}ListResponseDto } from './dto/{module-name}.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

@ApiTags('{Module Name}')
@ApiBearerAuth('access-token')
@Controller('{module-name}')
export class {ModuleName}Controller {
  constructor(private readonly {moduleName}Service: {ModuleName}Service) {}

  @Post()
  @ApiOperation({ summary: 'Tạo mới {tên entity}' })
  @ApiCreatedResponse({ type: {ModuleName}ResponseDto })
  create(@Body() dto: Create{ModuleName}Dto) {
    return this.{moduleName}Service.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách {tên entity}' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'size', required: false, type: Number })
  @ApiQuery({
    name: 'filterId',
    required: false,
    type: String,
    description: 'Lọc theo ID liên quan',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Tìm kiếm theo tên',
  })
  @ApiOkResponse({ type: {ModuleName}ListResponseDto })
  findAll(
    @Query('page') page?: number,
    @Query('size') size?: number,
    @Query('filterId') filterId?: string,
    @Query('search') search?: string,
  ): Promise<PaginationResponseDto<{ModuleName}ResponseDto>> {
    return this.{moduleName}Service.findAll(page, size, filterId, search);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy thông tin {tên entity} theo ID' })
  @ApiOkResponse({ type: {ModuleName}ResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.{moduleName}Service.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cập nhật thông tin {tên entity}' })
  @ApiOkResponse({ type: {ModuleName}ResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: Update{ModuleName}Dto,
  ) {
    return this.{moduleName}Service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa {tên entity}' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.{moduleName}Service.remove(id);
  }
}
```

**Quy tắc:**

- `@ApiTags` - Tên hiển thị trong Swagger (có khoảng trắng)
- `@ApiBearerAuth('access-token')` - Xác thực JWT
- `@ApiOperation({ summary: '...' })` - Mô tả tiếng Việt cho mỗi endpoint
- `@ParseUUIDPipe` cho tất cả param `id`
- Param DTO đặt tên `dto`, không dùng `createDto` hoặc `updateDto`
- **KHÔNG dùng** `@HttpCode`, `@ApiParam`, `@ApiNoContentResponse`

---

## 5. Module (`{module-name}.module.ts`)

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { {ModuleName}Service } from './{module-name}.service';
import { {ModuleName}Controller } from './{module-name}.controller';
import { {ModuleName}Entity } from './{module-name}.entity';
import { RelatedModule } from 'src/related/related.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([{ModuleName}Entity]),
    RelatedModule,  // Import MODULE, không import entity
  ],
  providers: [{ModuleName}Service],
  controllers: [{ModuleName}Controller],
  exports: [{ModuleName}Service],
})
export class {ModuleName}Module {}
```

**Quy tắc:**

- Import `TypeOrmModule.forFeature` chỉ với entity của module hiện tại
- Import **Module** của entity liên quan (không import Entity trực tiếp)
- Luôn `exports: [Service]` để module khác có thể sử dụng

---

## 6. Thêm Entity Name (`src/common/constant/error-messages.constant.ts`)

```typescript
export const ENTITY_NAMES = {
  // ... existing
  {MODULE_NAME}: '{Tên tiếng Việt}',
};
```

---

## 📋 Checklist tạo module mới

- [ ] Tạo entity với `@Entity`, extends `BaseEntity`
- [ ] Tạo `dto/create-{module-name}.dto.ts` với `CreateDto` và `UpdateDto`
- [ ] Tạo `dto/{module-name}.dto.ts` với `ResponseDto` và `ListResponseDto`
- [ ] Tạo service với CRUD operations
- [ ] Tạo controller với Swagger decorators
- [ ] Tạo module, import các module liên quan
- [ ] Thêm entity name vào `ENTITY_NAMES`
- [ ] Import module vào `AppModule`

---

## 🔧 Naming Conventions

| Loại                | Pattern                                               | Ví dụ                    |
| ------------------- | ----------------------------------------------------- | ------------------------ |
| Entity class        | `{ModuleName}Entity`                                  | `QuestionBankEntity`     |
| Service class       | `{ModuleName}Service`                                 | `QuestionBankService`    |
| Controller class    | `{ModuleName}Controller`                              | `QuestionBankController` |
| Module class        | `{ModuleName}Module`                                  | `QuestionBankModule`     |
| Repository variable | `{moduleName}Repo`                                    | `questionBankRepo`       |
| DB table name       | `snake_case`                                          | `question_bank`          |
| DB column name      | `snake_case`                                          | `exam_date`              |
| API route           | `kebab-case`                                          | `/question-bank`         |
| DTO files           | `create-{module-name}.dto.ts`, `{module-name}.dto.ts` |                          |
