> Cập nhật sau inventory ban đầu: Shift Report Phase 1 bổ sung 1 module/3 entity/1 migration (tổng 66/61/33), 0 API và 0 DTO; BaseEntity tách branch scope theo xác nhận user. Các số/count và ghi nhận “chưa chạy test/replay” phía dưới là snapshot task documentation trước implementation. Kết quả mới: build PASS; foundation 13 integration cases PASS trên fixture có baseline repair; RLS 38 checks PASS; Jest 30/31 suites, 180/182 tests PASS (2 Student Sale mock failures có sẵn). Pristine fresh replay FAIL do classroom_participant_permission thiếu CREATE migration. [Bằng chứng và giới hạn đầy đủ](../features/shift-report/PHASE_1_IMPLEMENTATION.md). Không xác minh production.

# Verification và phạm vi bằng chứng

Ngày phân tích: 04/11/2026. Phạm vi: checkout hiện tại, không phải chứng nhận production. [Nguồn composition root](../../src/app.module.ts).

## Kết quả inventory kiểm tra tĩnh

| Chỉ số | Kết quả | Cách đối chiếu |
|---|---|---|
| TypeScript trong src | 569 file: 539 production + 30 spec | Đọc nội dung source; loại .spec.ts khỏi production class/route inventory |
| Nest module | 65; 61 trong src/modules | @Module AST, metadata imports và spread CRM_MODULES; 65 reachable từ AppModule |
| HTTP controllers | 64 | @Controller production và registration trong module reachable |
| HTTP endpoint | 355 | Kết hợp literal @Controller + HTTP method decorator; 355 cặp method/full route duy nhất |
| DTO class | 374 | Class declarations trong file/path DTO; bao cả request/response và PartialType subclasses |
| Class trong service files | 75 (snapshot audit) | BaseService hiện là contract chung; đây không phải số provider active hiện tại |
| ORM entity | 58 | @Entity production, 58 table names duy nhất; đối chiếu từng tên với CRM_ENTITIES, không thiếu |
| CRUD resources/modules | 50/50 | CRM_RESOURCES và CRM_MODULES; không dùng số 49 cũ trong README/ERD |
| Migration files | 32 | src/database/migrations; chưa query ledger, không kết luận đã apply |
| Bảng infrastructure từ source | 3 | socket_io_attachments + branch_security.protected_table/reference_rule |
| Bảng DB live đã xác minh | 0 | Không có kết nối target thành công |
| Socket handlers | 12 / 3 namespaces | @SubscribeMessage trên 3 WebSocketGateway production |
| Module import cycle | Không thấy trong graph tĩnh đã resolve | Không mở rộng kết luận sang mọi TS import/DI/runtime graph |

Nguồn chính: [main.ts](../../src/main.ts), [AppModule](../../src/app.module.ts), [modules registry](../../src/modules/modules.ts), [entities registry](../../src/modules/entities.ts), [resource registry](../../src/crm/crm.resources.ts), [DataSource](../../src/database/data-source.ts), các controller/service/entity/DTO liên kết trong inventory.

## Mức hoàn thành theo phase

| Phase | Đã thực hiện | Giới hạn |
|---|---|---|
| Source discovery | Đọc package/lock, configs, toàn bộ src text và cấu trúc; nhận diện entry point/lifecycle | Không chạy build/start/deploy; không phân tích binary/dist/cache/dependency internals |
| Module architecture | Toàn bộ 65 module, imports/exports/providers/controllers/DTO/entity/service-method index và reverse module imports | Dynamic external consumers/DI/runtime behavior chưa xác minh |
| Database | Toàn bộ 58 entity, inherited columns/relations/indexes/enums và 32 migration inventory; đọc RLS installer | Chưa introspect schema, ledger, FK/index/policy deployed; chưa replay mọi migration |
| API | Toàn bộ 355 endpoint, signature/DTO, response metadata/static keys và guard/permission clues | Response inferred không thay runtime contract tests; chưa gọi live API hoặc truy toàn bộ frontend consumers |
| Business logic | Đọc sâu các workflow identity, lead/Sale, scheduling, student operations/import, portal/lesson/E-learning/library, finance, workspace, classroom/webhook/realtime | Không kiểm end-to-end bằng account thật; không xác nhận roadmap ngoài source |
| Authorization | Trace global guards/interceptors và object-level checks chính; branch RLS/trigger/readiness | Không kiểm effective DB role/policy hay penetration test |
| Integrations | Provider config, environment names, lifecycle và WS event inventory | Không gọi LiveKit/Zoom/SMTP/payment provider; không kiểm PM2/proxy/storage thực tế |
| Technical debt | 20 findings có evidence/root cause/impact/proposal và mức kiểm chứng | Không refactor, benchmark, EXPLAIN hoặc tái hiện mọi concurrency case |
| Reusability | Capability map và những base/helper cần tránh reuse mù | Không tạo component hoặc API mới |
| Documentation | 10 tài liệu hệ thống chính + DTO_CATALOG và VERIFICATION; link index vào tài liệu root hiện hữu | Snapshot ngày 04/11/2026, cần cập nhật theo thay đổi source |

“Toàn bộ” ở inventory nghĩa là tất cả khai báo thuộc tập source đã quét được liệt kê; không có nghĩa từng dòng implementation đã được chứng minh bằng runtime test. Phân tích semantic thủ công tập trung ở các service điều phối, authorization, finance/scheduling và integrations; CRUD wrappers được đối chiếu đường ủy quyền, không lặp lại phân tích generic cho 50 module.

## Database attempt: chỉ đọc và không thành công

Kết nối thử được cấu hình default_transaction_read_only=on, statement timeout và dự định dùng BEGIN READ ONLY để đọc information_schema/pg_catalog, không có statement ghi nghiệp vụ. Trong node analysis session, checkout không có .env; fallback kết nối mặc định bị EPERM. Lần đọc .env qua terminal kết thúc ENOENT trước khi tạo connection. Không có metadata live để đưa vào tài liệu; không chọn production/tunnel target khác từ trí nhớ hoặc từ credential suy đoán.

Không khởi động AppModule để tạo OpenAPI/runtime inventory: startup CrmSeedService có upsert authorization catalog; app boot vì vậy không phải hành động chỉ đọc. Không chạy migration hoặc synchronize.

## Tests hiện có: evidence source, chưa chạy trong lượt này

Trong src có 30 spec files, liệt kê dưới đây để developer tra coverage chủ đề. Việc tồn tại test hoặc kết quả đã ghi ở handoff cũ không được coi là test pass hiện tại. test/app.e2e-spec.ts chỉ dựng AppController/AppService và kiểm hello; không phải full AppModule integration.

- [src/app.controller.spec.ts](../../src/app.controller.spec.ts)
- [src/common/branch-scope/branch-transaction.service.spec.ts](../../src/common/branch-scope/branch-transaction.service.spec.ts)
- [src/common/guard/auth.guard.spec.ts](../../src/common/guard/auth.guard.spec.ts)
- [src/crm/crm.resources.spec.ts](../../src/crm/crm.resources.spec.ts)
- [src/crm/crm.schema.spec.ts](../../src/crm/crm.schema.spec.ts)
- [src/crm/crm.service.spec.ts](../../src/crm/crm.service.spec.ts)
- [src/crm/crm.student-sale.spec.ts](../../src/crm/crm.student-sale.spec.ts)
- [src/crm/permission.guard.spec.ts](../../src/crm/permission.guard.spec.ts)
- [src/database/harden-account-identity.spec.ts](../../src/database/harden-account-identity.spec.ts)
- [src/modules/auth/auth.service.spec.ts](../../src/modules/auth/auth.service.spec.ts)
- [src/modules/candidate-appointment/candidate-appointment.service.spec.ts](../../src/modules/candidate-appointment/candidate-appointment.service.spec.ts)
- [src/modules/class/class-schedule-plan.spec.ts](../../src/modules/class/class-schedule-plan.spec.ts)
- [src/modules/dashboard/crm-dashboard.service.spec.ts](../../src/modules/dashboard/crm-dashboard.service.spec.ts)
- [src/modules/dashboard/dashboard.service.spec.ts](../../src/modules/dashboard/dashboard.service.spec.ts)
- [src/modules/live-classroom/live-classroom.gateway.spec.ts](../../src/modules/live-classroom/live-classroom.gateway.spec.ts)
- [src/modules/live-classroom/live-classroom.service.spec.ts](../../src/modules/live-classroom/live-classroom.service.spec.ts)
- [src/modules/livekit/livekit-http.spec.ts](../../src/modules/livekit/livekit-http.spec.ts)
- [src/modules/livekit/livekit-webhook.service.spec.ts](../../src/modules/livekit/livekit-webhook.service.spec.ts)
- [src/modules/livekit/livekit.service.spec.ts](../../src/modules/livekit/livekit.service.spec.ts)
- [src/modules/portal/lesson-progress.events.spec.ts](../../src/modules/portal/lesson-progress.events.spec.ts)
- [src/modules/portal/lesson-progress.gateway.spec.ts](../../src/modules/portal/lesson-progress.gateway.spec.ts)
- [src/modules/portal/portal.service.spec.ts](../../src/modules/portal/portal.service.spec.ts)
- [src/modules/potential-candidate/potential-candidate.service.spec.ts](../../src/modules/potential-candidate/potential-candidate.service.spec.ts)
- [src/modules/student/student-operations.service.spec.ts](../../src/modules/student/student-operations.service.spec.ts)
- [src/modules/student/student-sale.helper.spec.ts](../../src/modules/student/student-sale.helper.spec.ts)
- [src/modules/system-settings/system-settings.service.spec.ts](../../src/modules/system-settings/system-settings.service.spec.ts)
- [src/modules/workspace/workspace.service.spec.ts](../../src/modules/workspace/workspace.service.spec.ts)
- [src/modules/zoom-token/zoom-token.service.spec.ts](../../src/modules/zoom-token/zoom-token.service.spec.ts)
- [src/realtime/resource-changes.interceptor.spec.ts](../../src/realtime/resource-changes.interceptor.spec.ts)
- [src/realtime/updates.gateway.spec.ts](../../src/realtime/updates.gateway.spec.ts)

- [Root e2e](../../test/app.e2e-spec.ts)
- [E2e config](../../test/jest-e2e.json)

## Scripts đã rà source, không thực thi

Bảng này chỉ ghi marker tĩnh để tránh chạy nhầm. “Không thấy marker” không chứng minh read-only: cần review toàn bộ import/call/target và API requests trước khi chạy. Không ghi credential hoặc literal token trong script vào tài liệu.

| Script | Marker tìm thấy | Execution |
|---|---|---|
| [scripts/audit-admin-name.cjs](../../scripts/audit-admin-name.cjs) | Không thấy marker trong phép quét; cần review thủ công | Không chạy |
| [scripts/audit-demo-branches.cjs](../../scripts/audit-demo-branches.cjs) | Không thấy marker trong phép quét; cần review thủ công | Không chạy |
| [scripts/audit-demo-isolation.cjs](../../scripts/audit-demo-isolation.cjs) | Không thấy marker trong phép quét; cần review thủ công | Không chạy |
| [scripts/audit-runtime-data.cjs](../../scripts/audit-runtime-data.cjs) | Không thấy marker trong phép quét; cần review thủ công | Không chạy |
| [scripts/audit-student-record.cjs](../../scripts/audit-student-record.cjs) | Không thấy marker trong phép quét; cần review thủ công | Không chạy |
| [scripts/cleanup-dalat-demo-isolation.cjs](../../scripts/cleanup-dalat-demo-isolation.cjs) | DELETE, Filesystem/process/ORM write marker | Không chạy |
| [scripts/cleanup-demo-db.cjs](../../scripts/cleanup-demo-db.cjs) | DELETE, Filesystem/process/ORM write marker | Không chạy |
| [scripts/create-dalat-admin.sql](../../scripts/create-dalat-admin.sql) | INSERT | Không chạy |
| [scripts/create-dalat-demo-class.cjs](../../scripts/create-dalat-demo-class.cjs) | INSERT | Không chạy |
| [scripts/create-dalat-demo-teacher.cjs](../../scripts/create-dalat-demo-teacher.cjs) | INSERT | Không chạy |
| [scripts/create-demo-branch-admin.cjs](../../scripts/create-demo-branch-admin.cjs) | CREATE, INSERT, DELETE | Không chạy |
| [scripts/create-demo-teacher.cjs](../../scripts/create-demo-teacher.cjs) | INSERT, DELETE | Không chạy |
| [scripts/create-isolated-demo.cjs](../../scripts/create-isolated-demo.cjs) | INSERT | Không chạy |
| [scripts/generate-crud.mjs](../../scripts/generate-crud.mjs) | Filesystem/process/ORM write marker | Không chạy |
| [scripts/inspect-course-db.cjs](../../scripts/inspect-course-db.cjs) | Không thấy marker trong phép quét; cần review thủ công | Không chạy |
| [scripts/normalize-student-phones.cjs](../../scripts/normalize-student-phones.cjs) | UPDATE, Filesystem/process/ORM write marker | Không chạy |
| [scripts/remove-demo-branches.cjs](../../scripts/remove-demo-branches.cjs) | DELETE, Filesystem/process/ORM write marker | Không chạy |
| [scripts/remove-demo-students.cjs](../../scripts/remove-demo-students.cjs) | DELETE, Filesystem/process/ORM write marker | Không chạy |
| [scripts/seed-star-courses.sql](../../scripts/seed-star-courses.sql) | ALTER, DROP, INSERT, UPDATE | Không chạy |
| [scripts/verify-branch-http.cjs](../../scripts/verify-branch-http.cjs) | CREATE, DELETE, Filesystem/process/ORM write marker | Không chạy |
| [scripts/verify-branch-security.cjs](../../scripts/verify-branch-security.cjs) | CREATE, INSERT, DELETE, UPDATE | Không chạy |
| [scripts/verify-lesson-library.cjs](../../scripts/verify-lesson-library.cjs) | DROP, CREATE, DELETE, Filesystem/process/ORM write marker | Không chạy |
| [scripts/verify-lesson-planner.cjs](../../scripts/verify-lesson-planner.cjs) | ALTER, CREATE, DELETE, INSERT, Filesystem/process/ORM write marker | Không chạy |

## Tài liệu có sẵn và xử lý sai lệch

Đã đối chiếu README, MODULE_PATTERN, ERD_Di_Ichi_CRM, common_overview và các handoff liên quan. Root docs chứa một số snapshot lịch sử (ví dụ số 49 bảng/resource và mô tả LiveKit trước đây), không được dùng thay source hiện tại. README được cập nhật 50 resources và link index mới; ERD thêm ranh giới source/DB cùng link dictionary; common_overview thêm liên kết pipeline/reuse hiện tại. Không sửa business logic, config hoặc schema để ép khớp tài liệu.

## Giới hạn xác minh quan trọng

- Không đọc dữ liệu cá nhân hoặc DB credentials để đưa vào output; chỉ dùng tên field/environment.
- Không chạy npm install, lint --fix, format, build, test, app bootstrap, generator, migration, commit, push hoặc deploy.
- Không có browser/device/frontend source audit toàn diện trong task backend này; references CRM/Teacher/Student là consumer/domain được source hỗ trợ, không phải live UI proof.
- Không có performance measurements/query plans, production load hoặc provider request/response proof.
- COMPLETE trong module inventory là đánh giá tương đối theo implementation source, không phải product acceptance hoặc security certification.
- Static response keys trong API inventory chỉ hỗ trợ navigation; DTO/TypeScript/Swagger không được nhầm với response live hoặc toàn bộ union/null branches.
- Các memory/handoff cũ chỉ hỗ trợ định hướng; số lượng và kết luận kỹ thuật chính đều đối chiếu source hiện tại.

## Duy trì bộ tài liệu

Khi thay controller/DTO, cập nhật API_INVENTORY và DTO_CATALOG. Khi thêm field/relation/index/migration/RLS, cập nhật DATABASE_SCHEMA và số liệu overview. Khi đổi state/permission/side effect, cập nhật BUSINESS_FLOWS/AUTHORIZATION/REUSABILITY_MAP. Khi đổi event/provider/config, cập nhật INTEGRATIONS. Gỡ hoặc đổi trạng thái technical debt sau khi có diff và verification tương ứng; không giữ số lượng findings cố định khi vấn đề đã được xử lý.

Đối chiếu tối thiểu trước khi coi snapshot tài liệu mới là hợp lệ: unique method/route; controller reachable; entity registry coverage; local Markdown links tồn tại; source line reference hợp lệ; không thêm secret; chỉ những file nằm trong scope được thay đổi. Kết quả QA của lượt này được ghi ở cuối tài liệu sau khi thực hiện.


## Kết quả QA tài liệu đã thực hiện

- 12 file Markdown trong docs/system; 355 dòng endpoint, 65 dòng module, 58 section entity khớp AST inventory.
- Không có literal method/route trùng; không thiếu entity trong CRM_ENTITIES; tất cả 65 module reachable.
- Kiểm local file links và source line references trong 12 tài liệu: không có link hỏng hoặc line vượt file. Kiểm bổ sung link trong 3 root Markdown đã cập nhật: không có link file local hỏng.
- So sánh nội dung toàn bộ 569 source TypeScript file với bản đã đọc đầu lượt: không thay đổi. Git status chỉ có 3 root Markdown được cập nhật và docs/ mới.
- Quét tài liệu cho JWT-like payload, private-key header, bcrypt hash: không thấy marker. Tài liệu chỉ ghi tên field/biến và không chép credential từ source hoặc environment. Đây là kiểm tra marker kèm review nội dung, không thay full DLP audit.
- git diff --check cho thay đổi tracked: đạt. Các file Markdown mới được kiểm trailing whitespace và newline riêng, không dùng formatter sửa source.
- Không chạy build/test vì không thay implementation; không có kết quả test runtime mới để báo pass.
