# System Overview — Di-Ichi CRM Services

Ngày phân tích: 04/11/2026. Phạm vi: checkout hiện tại, không phải chứng nhận production. [Nguồn composition root](../../src/app.module.ts).

## 1. Project overview

Backend quản trị trung tâm đào tạo và cổng Teacher/Student: tuyển sinh/Sale, học viên–phụ huynh, nhân sự, khóa/lớp/lịch, học tập, công nợ/thu tiền, báo cáo, nội dung và lớp online. Kiến trúc modular monolith; HTTP API và Socket.IO cùng process. Đây là index đọc nhanh; implementation source có ưu tiên hơn handoff cũ.

## 2. Technology stack

| Thành phần | Declared → lockfile |
|---|---|
| NestJS core/common/Express | ^11.0.1 → 11.1.28 |
| NestJS WebSockets/platform-socket.io | ^11.2.3 → 11.2.3 |
| TypeORM / PostgreSQL driver | ^1.1.0 → 1.1.0 / pg ^8.22.0 → 8.22.0 |
| TypeScript | ^5.7.3 → 5.9.3 |
| Socket.IO / PostgreSQL adapter | ^4.8.3 → 4.8.3 / ^0.5.0 → 0.5.0 |
| LiveKit SDK / JWT / hashing | 2.18.0 / jsonwebtoken 9.0.3 / bcryptjs 3.0.3 locked |
| Validation / API docs / Excel | class-validator 0.15.1, Swagger 11.4.7, xlsx 0.18.5 locked |
| Tests/process | Jest + ts-jest, pg-mem/PGlite; PM2 cluster config |

Nguồn: [package.json](../../package.json), [package-lock.json](../../package-lock.json). Version lockfile khác version production chưa kiểm. Bảng dependencies đầy đủ và lệnh build/run ở [ARCHITECTURE.md](ARCHITECTURE.md).

## 3. System architecture

Global AuthGuard + PermissionGuard → branch transaction/RLS → resource/workflow service → TypeORM/raw SQL PostgreSQL. 50 resource CRUD chủ yếu ủy quyền CrmService; Portal/Workspace/Settings/StudentOperations/LiveClassroom điều phối nghiệp vụ nhiều bảng. Resource invalidation và tiến độ dùng PostgreSQL LISTEN/NOTIFY, board cross-worker dùng Socket.IO PostgreSQL adapter. Files lưu local; media dùng LiveKit.

[Chi tiết kiến trúc và sơ đồ](ARCHITECTURE.md), [business flows](BUSINESS_FLOWS.md).

## 4. Module summary

**66 NestJS module**, gồm 62 trong src/modules và 4 module composition/hạ tầng. Tất cả reachable từ AppModule; **50 CRUD resource** trong CRM_RESOURCES/CRM_MODULES. Snapshot audit ban đầu ghi nhận **75 class trong service files**; BaseService hiện được dùng làm lớp nền cho toàn bộ service. Con số snapshot không đồng nghĩa số provider active hiện tại. Có 64 HTTP controller. Module graph tĩnh không thấy cycle.

Trạng thái: 58 COMPLETE theo phạm vi capability triển khai, 8 PARTIAL có giới hạn cụ thể (AuthSession, MessageJob/Channel/Recipient, QrPayment, StudentImport, ZoomToken và ShiftReport foundation). COMPLETE không chứng nhận đầy đủ roadmap hoặc production. [Từng module, entity, DTO, service, dependency và consumer](MODULE_INVENTORY.md).

## 5. Database summary

**61 entity → 61 bảng ORM**, tất cả trong CRM_ENTITIES; thêm **3 bảng infrastructure** khai báo bởi migration/helper: socket_io_attachments và hai bảng branch_security. **64 bảng được ghi nhận từ source; 0 bảng live đã xác minh.** Không gộp migration ledger vào 64. Có **33 file migration**, synchronize=false; chưa xác minh đã apply migration nào.

Core relations: student–enrollment–class–course; staff–class_staff–class; schedule nối lớp/teacher/room; user liên kết staff/student; role/permission qua joins; finance_transaction nối payment/refund/discount; portal_record chứa nội dung/progress có kind và version. [Toàn bộ table/column/type/FK/index/enum/cascade, ERD và duplication analysis](DATABASE_SCHEMA.md).

## 6. Business domains

Lead/Sale và lịch hẹn; identity/organization; học viên/ghi danh/chuyển lớp/bảo lưu/gia hạn; lớp và lịch tuần/dự kiến/thực tế; homework/điểm danh/điểm/chứng chỉ; lesson plan/E-learning/library; thu tiền/công nợ/giảm trừ; chăm sóc/marketing/HR records; notifications/reporting; online classroom. Teacher dùng StaffEntity, candidate dùng StudentEntity; tránh tạo bảng domain trùng tên giao diện. [Input → Processing → Database → Output](BUSINESS_FLOWS.md).

## 7. API overview

**355 HTTP endpoint** từ decorator production, không tính fixture test, Swagger middleware hoặc WS; không có duplicate literal method/route. **374 DTO class** trong source DTO files, cả request/response. Full route không có global prefix. Response chuẩn thường bọc success/message/data; pagination CRUD nằm trong data, một số list dùng items, download trả file.

[Từng endpoint, handler/service, request, response source, auth/permission/validation](API_INVENTORY.md); [field/validator/inheritance DTO](DTO_CATALOG.md). Có thêm **12 SubscribeMessage handlers** trên 3 WS namespace; [event inventory](INTEGRATIONS.md).

## 8. Authentication và authorization

JWT được kiểm account/person/branch active và tokenVersion mỗi protected request. ADMIN bypass resource permission nhưng vẫn branch-scoped; SUPER_ADMIN có rule riêng và không vào branch transaction. Teacher/Student còn cần assignment/enrollment/owner/audience check. Sale scope dựa assignedSaleUserId. Department/Leader/Manager isolation chưa được chứng minh. AuthSession tồn tại nhưng login chưa có refresh/logout flow tích hợp.

[Guard, decorator, RLS, ownership và entry-point boundaries](AUTHORIZATION.md).

## 9. External integrations

PostgreSQL persistence/RLS/NOTIFY/Socket adapter; LiveKit SDK + signed webhook; Zoom SDK token signer; local private files; Excel parser; Swagger; PM2/Nest logging. Chưa có bằng chứng worker email/SMS, Redis, broker queue, payment settlement gateway, cron hoặc APM exporter trong backend composition.

[Config names, lifecycle, events và trạng thái source/runtime](INTEGRATIONS.md).

## 10. Reusable components

Reuse AuthGuard/Permission/Roles/User, BranchTransactionService, CrmService/registry/entities, StudentOperations và Sale helper, Portal.context/scope, lesson progress grading/publication, schedule preview/convert, finance ledger/recalc, notification và realtime invalidation. BaseService được giữ làm contract chung cho mọi service; transaction.utils và AuthorizationMiddleware cũ đã được xoá sau khi xác nhận không có caller.

[Capability → component → reuse strategy](REUSABILITY_MAP.md).

## 11. Known limitations và technical debt

20 findings: **4 HIGH, 12 MEDIUM, 4 LOW**. Ưu tiên: import row partial persistence; mật khẩu bootstrap dùng chung; Zoom token thiếu session/host authorization; app-level login brute-force protection chưa thấy. Các điểm tiếp theo: aggregate concurrency, snapshot lớn, attendance duplicate semantics, enrollment expiry, money precision, delete/status workflow và schema/migration drift. Phân biệt rủi ro suy ra với lỗi runtime đã tái hiện.

[Evidence/root cause/impact/proposal từng finding](TECHNICAL_DEBT.md). Không có sửa logic hoặc DB trong task này.

## 12. Development guidelines và verification

Trước feature mới: đọc reuse map → inventory API/schema → service/workflow và authorization. Phân biệt user.id/staff.id/student.id; branch client gửi không phải trusted scope. Dùng workflow khi cần history/recalc/audit; giữ registry/entity/DTO/migration và realtime consumers nhất quán. Không xem snapshot hoặc derived field là dữ liệu thừa trước khi hiểu business owner/version/history.

Đã quét 569 file TypeScript trong src (539 production, 30 spec), đọc cấu hình và các đường nghiệp vụ chính. Inventory được đối chiếu AST, module reachability, entity registry và literal route uniqueness. Chưa chạy backend, build/test, migration, browser, provider media hoặc production DB. Checkout không có .env; không có schema live để khẳng định deployment.

[Verification chi tiết, nguồn bằng chứng và giới hạn](VERIFICATION.md).

## Tài liệu chuyên đề hiện hữu

Giữ các handoff hiện có làm lịch sử/chi tiết consumer, không nhân bản toàn bộ nội dung: [MODULE_PATTERN](../../MODULE_PATTERN.md), [Common overview](../../common_overview.md), [ERD cũ](../../ERD_Di_Ichi_CRM.md), [Portal API](../../PORTAL_API.md), [System settings](../../SYSTEM_SETTINGS_API.md), [Branch security](../../BRANCH_SECURITY_HANDOFF.md), [LiveKit](../../FE_LIVEKIT_HANDOFF.md), [Lesson planner](../../LESSON_PLANNER_HANDOFF.md), [Lesson library](../../LESSON_LIBRARY_HANDOFF.md), [Class plan](../../CLASS_SCHEDULE_PLAN_HANDOFF.md), [Student account](../../STUDENT_ACCOUNT_HANDOFF.md), [CRM data audit](../../CRM_API_DATA_AUDIT.md). Các xác nhận test/deploy trong handoff cũ không phải verification của lượt này.

## Cập nhật Shift Report Phase 1

Có 3 entity/schema foundation (template/report/revision), 9 feature permissions và RLS incremental; chưa có report service/controller/DTO/API. BaseEntity chỉ còn 5 audit columns; scope cũ chuyển sang BranchScopedEntity, không đổi schema legacy. [Implementation evidence và blockers](../features/shift-report/PHASE_1_IMPLEMENTATION.md). Fresh install nguyên trạng đang bị chặn bởi classroom_participant_permission thiếu migration tạo bảng; chưa thay production DB.
