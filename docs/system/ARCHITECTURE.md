# Kiến trúc hệ thống

Ngày phân tích: 04/11/2026. Phân tích source hiện tại; chưa xác minh deployment hoặc DB thực tế.

## Composition và deployment unit

Đây là modular monolith NestJS chạy Express, PostgreSQL/TypeORM và Socket.IO trong cùng process. Không thấy microservice transport, message broker hoặc worker process độc lập trong composition root. [AppModule](../../src/app.module.ts), [bootstrap](../../src/main.ts), [PM2](../../ecosystem.config.js).

```mermaid
flowchart TD
  Clients[CRM / Teacher / Student consumers] --> HTTP[Express HTTP controllers]
  Clients --> WS[Socket.IO gateways]
  HTTP --> Auth[AuthGuard và PermissionGuard]
  Auth --> Scope[BranchScopeInterceptor]
  Scope --> CRUD[Resource services]
  Scope --> Workflows[Portal / Workspace / Settings / Student Operations]
  CRUD --> CRM[CrmService và CRM_RESOURCES]
  CRM --> ORM[TypeORM repository / EntityManager]
  Workflows --> ORM
  ORM --> PG[(PostgreSQL và RLS)]
  Scope --> Changes[ResourceChangesInterceptor]
  Changes --> Notify[PostgreSQL LISTEN / NOTIFY]
  Notify --> WS
  WS --> Adapter[PostgreSQL Socket.IO adapter]
  Workflows --> Files[Private/local upload storage]
  Workflows --> LiveKit[LiveKit server SDK]
```

Sơ đồ thể hiện logical dependencies, không khẳng định các external consumer đã deploy hoặc API bên ngoài đang hoạt động.

## Hai cách triển khai business service

1. **CRUD theo registry:** 50 resource trong [crm.resources.ts](../../src/crm/crm.resources.ts) có entity/DTO/controller/module riêng. Phần lớn service chuyển tiếp vào `CrmService`. Service này whitelist payload, kiểm tra FK, xử lý unique error, quản lý transaction, lịch học và recalculate tài chính. Không có custom repository layer độc lập phủ mọi module; dùng TypeORM Repository/EntityManager hoặc raw SQL.
2. **Workflow service:** Portal, LessonPlan, Elearning, Workspace, SystemSettings, PotentialCandidate, CandidateAppointment, StudentOperations, Dashboard và LiveClassroom trực tiếp đọc/ghi nhiều repository để thực hiện quyền/nghiệp vụ riêng. Không được cho rằng mọi write đều đi qua `CrmService` và tự recalculate/audit.

[CrmService](../../src/crm/crm.service.ts), [PortalService](../../src/modules/portal/portal.service.ts), [WorkspaceService](../../src/modules/workspace/workspace.service.ts), [StudentOperationsService](../../src/modules/student/student-operations.service.ts).

66 module đều reachable từ AppModule; 50 module được gom trong `CRM_MODULES`, các module đặc thù được import trực tiếp hoặc qua module khác. Phân tích graph import module tĩnh không phát hiện cycle. Graph này không chứng minh không có mọi dạng cycle ở TypeScript import/DI/runtime. Dependency và consumer trực tiếp của từng module ở [MODULE_INVENTORY.md](MODULE_INVENTORY.md).

## Request lifecycle và transaction

- RequestLoggerMiddleware log request bằng `sanitizeData`.
- Global AuthGuard xác minh JWT và identity hiện tại trong DB; PermissionGuard kiểm tra permission metadata trước interceptor.
- RolesGuard chỉ chạy trên controller/handler có `UseGuards(RolesGuard)`.
- BranchScopeInterceptor yêu cầu branch cho user khác SUPER_ADMIN và chạy handler trong `BranchTransactionService.run`.
- Branch transaction kiểm tra `branch_security.ready()` và entity coverage, đặt `crm.branch_id` transaction-local. AsyncLocalStorage và proxy `DataSource.createQueryRunner` giúp cả repository/raw SQL dùng cùng connection; nested transaction dùng savepoint. Query trên connection đó được serialize.
- ResourceChangesInterceptor xử lý mutation thuộc whitelist resource, dùng `pg_notify` trong transaction. Các route answers/visit/upload thường xuyên được loại theo rule source.
- ValidationPipe thực hiện transform, whitelist, forbidNonWhitelisted. Controller chuyển DTO vào service; các business validation vẫn ở service.
- ResponseLoggerInterceptor và SuccessResponseInterceptor log/bọc response. AllExceptionsFilter chuẩn hóa lỗi HTTP và chuyển WS error cho BaseWsExceptionFilter.

[AppModule](../../src/app.module.ts), [BranchTransactionService](../../src/common/branch-scope/branch-transaction.service.ts), [BranchScopeInterceptor](../../src/common/branch-scope/branch-scope.interceptor.ts), [ResourceChangesInterceptor](../../src/realtime/resource-changes.interceptor.ts), [main.ts](../../src/main.ts).

SUPER_ADMIN và public request không tự có branch transaction này. Guard/login thực hiện các truy vấn nhận diện trước scoped handler; WS có đường xác thực và authorization riêng. `current_branch() IS NULL` trong policy cho phép ngữ cảnh không scope, nên không sao chép raw DataSource access sang một entry point mới mà bỏ qua authorization.

## Data ownership và persistence

- `BaseEntity`: đúng 5 audit columns. `BranchScopedEntity extends BaseEntity` bổ sung nullable `scopeBranchId` cho 58 entity legacy; strict base của Shift Report dùng scope NOT NULL/timestamptz riêng.
- ORM model: 61 entity; 50 resource CRUD, 8 entity portal/library/workspace/classroom/LiveKit và 3 entity Shift Report foundation.
- JSONB hỗ trợ nội dung mở rộng: `portal_record.content`, `crm_workspace_record.content`, library attributes/arrays và các metadata khác. `portal_record.owner_id`/`parent_id` là polymorphic reference tùy kind.
- Migration quản lý RLS policy/trigger/function, expression index email, các bảng infrastructure. `synchronize:false` là deliberate boundary.
- Dữ liệu filesystem không nằm cùng atomic transaction PostgreSQL; upload/retention cần đánh giá riêng.

[DATABASE_SCHEMA.md](DATABASE_SCHEMA.md), [branch-security.ts](../../src/database/branch-security.ts), [entities registry](../../src/modules/entities.ts).

## Source layout và convention thực tế

| Path | Vai trò |
|---|---|
| `src/main.ts`, `src/app.module.ts` | Bootstrap HTTP/WS, global providers và composition |
| `src/modules/<domain>` | Domain entity, DTO, service/controller/module; có exception nhiều service/entity/controller mỗi module |
| `src/crm` | Resource registry, generic CRUD/business rules, permission guard, startup seed |
| `src/common/branch-scope` | Request transaction và RLS context |
| `src/common` | Guard/decorator/DTO/entity base, log/filter/interceptor, utils |
| `src/realtime` | PostgreSQL event listener, resource invalidation gateway, cluster adapter |
| `src/database` | DataSource config, RLS installer; `migrations/` có 33 file |
| `src/**/*.spec.ts` | Unit và integration test colocated; nhiều test dùng DB giả lập/cô lập |
| `test/` | Nest e2e entry và Jest config |
| `scripts/` | CRUD generation, audit/verify và nhiều script seed/cleanup/import có side effect |
| Root Markdown | Handoff/API/ERD chuyên đề đã tồn tại |
| `docs/system` | Index hệ thống và inventory truy vết source trong lần phân tích này |

Không có thư mục root `config/` hoặc `database/` riêng trong inventory; database ở `src/database`, cấu hình ở root và source. Không đọc binary workbook, dist, cache, large logs hoặc node_modules như nguồn business logic.

`MODULE_PATTERN.md` là hướng dẫn ban đầu, có ví dụ template không phải implementation hiện tại. Thực tế resource modules chủ yếu import CrmModule và ủy quyền CrmService, không tuân thủ nguyên xi ví dụ inject service quan hệ trong template. Ưu tiên module hiện hữu cùng domain và registry trước khi scaffold. [MODULE_PATTERN.md](../../MODULE_PATTERN.md), [PaymentService](../../src/modules/payment/payment.service.ts), [rules.md](../../rules.md).

## Build, dependency và configuration

`package.json` và `package-lock.json` quản lý dependencies npm. Stack và version declared/locked đầy đủ ở [SYSTEM_OVERVIEW.md](SYSTEM_OVERVIEW.md). TypeScript target ES2023, module/moduleResolution NodeNext, decorator metadata bật, strictNullChecks bật nhưng noImplicitAny tắt. Nest CLI build xóa outDir; tsconfig build loại spec/test. Jest root `src`, ts-jest và alias `src/`.

| Lệnh hiện hữu | Hành vi source | Trạng thái trong lần phân tích |
|---|---|---|
| `npm run start`, `start:dev`, `start:debug` | Khởi động Nest; kết nối DB và startup seed ghi authorization catalog | Không chạy |
| `npm run start:prod` | Chạy `dist/main` | Không chạy |
| `npm run build` | Nest build, ghi/xóa dist | Không chạy vì chỉ tạo tài liệu |
| `npm test`, `test:e2e` | Jest; cần xem setup/DB từng suite | Không chạy; không có thay đổi code cần kiểm thử |
| `npm run lint`, `format` | Có `--fix`/`--write`, sửa source | Không chạy |
| `npm run migration:run/revert` | Thay đổi DB | Không chạy |
| `npm run generate:crud` | Sinh/ghi code dựa trên registry | Không chạy |
| `npm run deploy` | git pull, npm install, build, migration, PM2 reload | Không chạy |
| `test:branch-db/http`, `test:lesson-library/planner` | Integration scripts; phải đọc để xác định setup/write/cleanup | Không chạy |

ConfigModule global và `dotenv/config` trong DataSource đọc environment. Không có config validation schema ở `ConfigModule.forRoot`. PM2 khai báo 4 cluster workers, port cấu hình 3004; main fallback 3000. Không suy ra Node engine bắt buộc vì package.json không khai báo engines. Không ghi default credential hoặc secret vào bộ tài liệu này.

## Background lifecycle

Không tìm thấy `@nestjs/schedule`, Cron/Interval decorator hoặc queue processor trong production source. Có startup seed `CrmSeedService.onApplicationBootstrap`; patch QueryRunner ở BranchTransactionService.onModuleInit; PostgreSQL listener reconnect/backoff và socket token-expiry timer. MessageJob/Channel/Recipient hiện chỉ có persistence CRUD. Schedule alert được tính khi API được gọi, không phải cron gửi notification. Xem [INTEGRATIONS.md](INTEGRATIONS.md).

## Khi phát triển tiếp

Đọc overview → reuse map → endpoint/entity liên quan → workflow/authorization. Giữ đồng bộ registry/entity/DTO/migration; tránh chỉnh registry rồi chạy generator lên module đã có custom logic. Không đưa branchId/userId/role do client gửi thành trusted scope. Chọn workflow service hiện hữu khi cần state transition, audit hoặc nhiều bảng. Các vấn đề cần xử lý trước feature mới nằm ở [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md).

## Dependency versions — package/lock snapshot

Declared ranges và resolved version trong lockfile, không phải xác minh installed/deployed package. Không chạy npm install/update/audit.

| Package | Declared | Locked |
|---|---|---|
| `@nestjs/common` | `^11.0.1` | `11.1.28` |
| `@nestjs/config` | `^4.0.4` | `4.0.4` |
| `@nestjs/core` | `^11.0.1` | `11.1.28` |
| `@nestjs/mapped-types` | `*` | `2.1.1` |
| `@nestjs/platform-express` | `^11.0.1` | `11.1.28` |
| `@nestjs/platform-socket.io` | `^11.2.3` | `11.2.3` |
| `@nestjs/swagger` | `^11.4.5` | `11.4.7` |
| `@nestjs/typeorm` | `^11.0.3` | `11.0.3` |
| `@nestjs/websockets` | `^11.2.3` | `11.2.3` |
| `@socket.io/postgres-adapter` | `^0.5.0` | `0.5.0` |
| `bcryptjs` | `^3.0.3` | `3.0.3` |
| `class-transformer` | `^0.5.1` | `0.5.1` |
| `class-validator` | `^0.15.1` | `0.15.1` |
| `jsonwebtoken` | `^9.0.3` | `9.0.3` |
| `livekit-server-sdk` | `^2.18.0` | `2.18.0` |
| `pg` | `^8.22.0` | `8.22.0` |
| `reflect-metadata` | `^0.2.2` | `0.2.2` |
| `rxjs` | `^7.8.1` | `7.8.2` |
| `socket.io` | `^4.8.3` | `4.8.3` |
| `typeorm` | `^1.1.0` | `1.1.0` |
| `xlsx` | `^0.18.5` | `0.18.5` |
