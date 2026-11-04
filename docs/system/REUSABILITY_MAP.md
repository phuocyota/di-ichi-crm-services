# Reusability map

Ngày phân tích: 04/11/2026. Mục tiêu: tra capability hiện hữu trước khi tạo module/table/API mới. Các đường dẫn dưới đây là implementation hiện tại, không chỉ template.

## Capability map

| Capability | Existing component | Reuse strategy / boundary |
|---|---|---|
| Authentication | AuthGuard, AuthService | Reuse global guard và account/tokenVersion checks; không tự decode JWT rồi tin payload |
| Current user | User decorator, JwtPayload | Lấy từ request.user đã verify; không nhận actor tùy ý trong body |
| Resource permissions | PermissionGuard và Permission decorator | Dùng resource.action; đăng ký metadata đúng, admin bypass khác branch scope |
| Role allowlist | RolesGuard + Roles | Dùng cả decorator và UseGuards; UserType không phải role code trong DB |
| Admin classification | isAdministrator | Reuse ADMIN/SUPER_ADMIN distinction; không cho ADMIN bypass RLS |
| Branch transaction | BranchTransactionService.run | Reuse cho entry point ngoài HTTP khi đã authenticate và có branch; không đổi tenant giữa transaction |
| CRM CRUD | CrmService + CRM_RESOURCES + module service hiện hữu | Reuse create/findAll/findOne/update/remove và validation/FK/recalc; ưu tiên API có sẵn |
| Core entities | CRM_ENTITIES, CRM_ENTITY_MAP, BaseEntity/BranchScopedEntity | Reference entity đúng ID; registry 50 CRUD không bao hết 61 entity |
| Pagination | PaginationRequestDto/ResponseDto | page/size 1–100, search và response nesting; không tạo pagination contract riêng nếu không cần |
| Payload/entity mapping | CrmService.toResponse, auto-map utilities | CRUD response copy record rồi loại hidden fields theo registry; payload mới dùng whitelist; utility không tự cấp quyền hoặc thay projection |
| Error/logging | AllExceptionsFilter, sanitizeData, logger middleware/interceptors | Reuse envelope/log masking; bổ sung field masking nếu domain mới đưa secret vào nested data |
| Organization catalogs | Branch/Department/Position/Specialty/Staff | Reference ID; chưa có manager/department ACL tự động |
| User account | UserAccountEntity + SystemSettingsService | Staff/student relation; provisioning/lock/reset/roles dùng workflow có audit và token invalidation |
| Teacher | StaffEntity(type TEACHER), ClassStaffEntity | Không tạo teacher table; phân biệt staffId với userId và teacher từng session |
| Lead/customer/candidate | PotentialCandidateService + StudentEntity + Guardian | Reuse trial student/guardian/note metadata, explicit Sale assignment; không tạo candidate table trùng |
| Sale assignment | resolveStudentSale và StudentService.assignSale | UserAccount ID của KINH_DOANH, đúng branch/active; creator chỉ audit |
| Appointment | CandidateAppointmentService | Reuse branch/identity/date mapping; customer/phone/roomName có thể là snapshot |
| Student lifecycle | StudentOperationsService | Chuyển lớp/reserve/stop/extend có lock, validation và audit; không thay bằng patch status rời rạc |
| Student aggregate profile | StudentProfileService.getProfile | Read projection nhiều bảng, giữ admin/permission boundary |
| Excel student import | StudentImportService + excel-parser.util | Reuse parser/lookup mapping; phải giải quyết atomicity/partial persistence trước khi mở rộng workflow |
| Class assignment | ClassStaff/Room/WeeklySchedule modules | Reuse joins và unique constraints; teacher self-read đúng staffId trên GET class-staff |
| Planned schedules | buildClassSchedulePlan, previewClassPlan, convertClassPlan | Preview/hash/convert hiện có; không tạo planned_schedule table/API song song |
| Batch schedules | CrmService.createSchedules qua WorkspaceService | Giữ overlap checks, resource locks và transaction |
| Portal visibility | PortalService.context/scope | Reuse Teacher/Student identity/class membership; context teacher bao gồm assistant link |
| Homework/submission/score | PortalService + entities CRUD | Portal cho teacher/student object access; CRM CRUD cho resource permissions; dùng đúng entry point |
| Attendance | PortalService.attendance / WorkspaceService.attendance | Cùng cập nhật presence + status; xem khác timestamp semantics trước khi reuse/refactor |
| Quiz/exam | PortalService.saveRecord/startAttempt/answers | Reuse time windows, question validation, attempt locks, grading và answer redaction |
| Lesson authoring | LessonPlanService, LessonPlanDto | Reuse owner/revision/ready scope và appearance/file validation |
| Student lesson answers | LessonProgressService, gradeAnswer/summarizeLesson | Reuse revision check, per-block merge và targeted notification; owner dùng user.id |
| E-learning publication | ElearningService | Reuse versioned snapshot, publish/withdraw/visit; không dùng live draft thay publication |
| Shared library | LessonLibraryService, library_lesson/asset | Reuse class/audience/branch access và controlled local download; admin ownership khác teacher plan |
| CRM documents | Document/ClassDocument/FileObject | Reuse association/metadata; file bytes và authorization phụ thuộc storage consumer |
| Finance | FinanceTransaction/Payment/Refund và CrmService.recalculateFinance | Integrate existing ledger/aggregates; không tính công nợ bằng công thức độc lập khác |
| Discount application | transaction_* joins và manual_discount | Giữ appliedAmount snapshot; không tự recompute lịch sử từ discount catalog hiện tại |
| Receipt/debt/QR | Existing Receipt/DebtSchedule/QrPayment | Reuse persistence; chưa có provider settlement/email invoice pipeline được chứng minh |
| Workspace extension | WorkspaceRecordEntity + WorkspaceService | source/campaign/care/HR kinds hiện có; không thêm table chỉ để lưu cùng metadata |
| Notifications | WorkspaceService.notify + NotificationEntity | In-app, target account/class/staff đã validate; recipient/user từ trusted identity |
| Reporting | Dashboard services, Workspace.metrics, summary methods | Reuse source aggregates; kiểm định nghĩa metric/timezone trước khi gộp |
| Audit history | AuditLogEntity + workflow audit helpers | Ghi trong cùng manager transaction; generic CRUD không tự audit toàn bộ mutation |
| Online classroom access | LiveClassroomService.authorizeSchedule/authorizeRealtime | Reuse account/enrollment/assignment/join-window/permissions; không nhận host role từ client |
| Media | LiveKitService + SessionStoreService | Reuse room/token/webhook integration; không thêm provider layer nếu scope không cần |
| Resource refresh | ResourceChangesInterceptor + RealtimeEvents + UpdatesGateway | Gửi resource/IDs và refetch authorized API; không broadcast row data qua branch channel |
| Lesson report refresh | LessonProgressService + LessonProgressGateway | Target teacher/plan; không invalidate snapshot cả lớp theo mỗi answer |
| Whiteboard/participant events | LiveClassroomGateway + PostgresIoAdapter | Reuse per-event permission và cross-worker broadcast; không coi event state là persisted content |

## Source index cho shared components

- [AuthGuard](../../src/common/guard/auth.guard.ts), [AuthService](../../src/modules/auth/auth.service.ts), [User decorator](../../src/common/decorator/user.decorator.ts), [JwtPayload](../../src/common/interface/jwt-payload.interface.ts).
- [PermissionGuard](../../src/crm/permission.guard.ts), [Permission decorator](../../src/crm/permission.decorator.ts), [RolesGuard](../../src/common/guard/roles.guard.ts), [Roles](../../src/common/decorator/roles.decorator.ts), [isAdministrator](../../src/common/branch-scope/administrator.ts).
- [BranchTransactionService](../../src/common/branch-scope/branch-transaction.service.ts), [BaseEntity](../../src/common/sql/base.entity.ts), [Pagination DTO](../../src/common/dto/pagination.dto.ts), [BaseDto](../../src/common/dto/base.dto.ts).
- [CrmService](../../src/crm/crm.service.ts), [resources](../../src/crm/crm.resources.ts), [entities](../../src/modules/entities.ts), [mapping](../../src/common/utils/auto-map.util.ts), [array diff](../../src/common/utils/array-diff.utils.ts), [sanitizeData](../../src/common/utils/sanitize-data.util.ts).
- [SystemSettingsService](../../src/modules/system-settings/system-settings.service.ts), [StudentOperations](../../src/modules/student/student-operations.service.ts), [StudentProfile](../../src/modules/student/student-profile.service.ts), [Sale helper](../../src/modules/student/student-sale.helper.ts), [PotentialCandidate](../../src/modules/potential-candidate/potential-candidate.service.ts), [Appointments](../../src/modules/candidate-appointment/candidate-appointment.service.ts).
- [PortalService](../../src/modules/portal/portal.service.ts), [LessonPlan](../../src/modules/portal/lesson-plan.service.ts), [LessonProgress](../../src/modules/portal/lesson-progress.service.ts), [grading utils](../../src/modules/portal/lesson-progress.ts), [Elearning](../../src/modules/portal/elearning.service.ts), [Library](../../src/modules/lesson-library/lesson-library.service.ts).
- [Class plan utils](../../src/modules/class/class-schedule-plan.ts), [WorkspaceService](../../src/modules/workspace/workspace.service.ts), [Workspace metrics](../../src/modules/workspace/workspace.metrics.ts), [Dashboard](../../src/modules/dashboard/dashboard.service.ts), [CRM Dashboard](../../src/modules/dashboard/crm-dashboard.service.ts).
- [LiveClassroomService](../../src/modules/live-classroom/live-classroom.service.ts), [LiveKitService](../../src/modules/livekit/livekit.service.ts), [SessionStore](../../src/modules/livekit/livekit-session-store.service.ts), [RealtimeEvents](../../src/realtime/realtime-events.service.ts), [resource interceptor](../../src/realtime/resource-changes.interceptor.ts).

## Thành phần cần đánh giá trước khi reuse

`BaseService` có code nhưng không tìm thấy production class extends nó. `runInTransaction` mở QueryRunner nhưng callback không nhận manager; `delete` chỉ cập nhật updatedBy dù comment nói soft-delete. Xem như utility cũ cần review, không phải base chuẩn cho workflow mới. [BaseService](../../src/common/sql/base.service.ts).

`AuthorizationMiddleware` không được AppModule apply; thiếu DB checks/tokenVersion so với AuthGuard. Không reuse làm authentication chính. [Middleware](../../src/common/middleware/authorization.middleware.ts).

`transaction.utils.ts` có helper transaction riêng: kiểm caller và manager propagation trước khi dùng; các workflow hiện hữu đang dùng DataSource.transaction/BranchTransactionService. Không suy ra mọi helper có cùng nested-scope behavior. [Transaction utils](../../src/common/database/transaction.utils.ts).

`scripts/generate-crud.mjs` là code generator có ghi source; không chạy để “đồng bộ tài liệu”. Đọc custom module hiện hữu trước, nhất là Student/Class/Schedule/UserAccount. Script audit/verify/demo/cleanup có tên dễ gây nhầm; cần đọc hành vi trước khi chạy trên DB. [Generator](../../scripts/generate-crud.mjs), [scripts directory](../../scripts).

## Quy trình tra cứu trước feature mới

1. Tìm capability trong bảng trên, xác định domain owner và các trạng thái nghiệp vụ.
2. Kiểm [database dictionary](DATABASE_SCHEMA.md) và [API inventory](API_INVENTORY.md) để reference table/API hiện có.
3. Đọc service implementation, [business flow](BUSINESS_FLOWS.md) và [authorization](AUTHORIZATION.md); phân biệt userId/staffId/studentId, branch/assignment/owner.
4. Chọn workflow hiện hữu nếu cần nhiều bảng, history, recalc hoặc publish/version; không bỏ qua bằng repository.save trực tiếp.
5. Nếu cần schema/capability mới, ghi rõ vì sao component hiện có chưa đáp ứng; giữ source entity/registry/DTO/migration/realtime consumer nhất quán.
6. Đối chiếu technical debt và chạy kiểm thử phù hợp trong task triển khai riêng. Bộ tài liệu này không cấp phép chạy migration hoặc thay đổi dữ liệu.

## Shift Report foundation

[ShiftReportModule](../../src/modules/shift-report/shift-report.module.ts) có 3 entity và không có generic CRUD/HTTP API. Module tương lai cần dùng nền này, không tạo report table thứ hai trong Workspace. [Permissions](../../src/modules/shift-report/shift-report.permissions.ts) reuse CrmSeedService và Settings catalog; [incremental RLS](../../src/database/branch-security-table.ts) reuse đúng 4 policies/2 named scope triggers. BaseEntity đúng 5 audit fields; [BranchScopedEntity](../../src/common/sql/branch-scoped.entity.ts) mang scope cho CRM legacy, không sửa audit types. [Implementation evidence](../features/shift-report/PHASE_1_IMPLEMENTATION.md).
