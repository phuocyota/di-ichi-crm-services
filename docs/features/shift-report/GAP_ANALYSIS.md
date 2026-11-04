# Shift Report — Gap Analysis và bằng chứng

Trạng thái: **DESIGN PROPOSAL**, 04/11/2026. `REUSE` = capability hiện hữu dùng trực tiếp; `EXTEND` = phải bổ sung policy/adapter/registration; `CREATE` = capability mới; `UNKNOWN` = thiếu event/schema hoặc business rule để kết luận. Các loại có thể kết hợp trong một requirement.

## 1. Tài liệu đã đối chiếu và verification boundary

Đã đọc bộ [System Documentation](../../system/SYSTEM_OVERVIEW.md): SYSTEM_OVERVIEW, ARCHITECTURE, DATABASE_SCHEMA, MODULE_INVENTORY, API_INVENTORY, DTO_CATALOG, BUSINESS_FLOWS, AUTHORIZATION, REUSABILITY_MAP, INTEGRATIONS và VERIFICATION; các inventory lớn được đọc theo domain/route/DTO liên quan. `docs/system/ERD_Di_Ichi_CRM.md` không tồn tại; dùng [ERD ở root](../../../ERD_Di_Ichi_CRM.md). Đã đối chiếu [common_overview](../../../common_overview.md), [MODULE_PATTERN](../../../MODULE_PATTERN.md), [System Settings API](../../../SYSTEM_SETTINGS_API.md), [CRM data audit](../../../CRM_API_DATA_AUDIT.md), [Branch security handoff](../../../BRANCH_SECURITY_HANDOFF.md) và rules.md.

Ưu tiên source hiện tại khi tài liệu cũ mô tả thiếu guard, pipeline hoặc cardinality. Search production source không thấy shift report, approver/manager hierarchy hoặc module employee shift. Đây là kết luận về checkout hiện tại, không khẳng định ngoài repo/production DB không có table bổ sung.

DB: không có `.env`; không có đủ `DB_HOST` + `DB_DATABASE` được cấu hình trong execution environment. Không kết nối mặc định hoặc tìm credential nơi khác. **Chưa introspect DB, RLS effective role, migration ledger, staffing hoặc department data.** Không dùng verification của lượt tài liệu trước làm bằng chứng DB hiện tại.

<a id="evidence"></a>

## 2. Evidence catalog

| ID | Source đã xác minh | Kết luận dùng cho thiết kế |
|---|---|---|
| E01 | [StaffEntity](../../../src/modules/staff/staff.entity.ts), [DepartmentEntity](../../../src/modules/department/department.entity.ts), [UserAccountEntity](../../../src/modules/user-account/user-account.entity.ts) | Có staff/user/branch/department; departmentId nullable; không có reviewer/manager relation |
| E02 | [WorkspaceRecordEntity](../../../src/modules/workspace/workspace-record.entity.ts), [WorkspaceRecordDto](../../../src/modules/workspace/workspace.dto.ts), [WorkspaceService.saveRecord](../../../src/modules/workspace/workspace.service.ts#L256) | Có staff-kpi/staff-attendance/care nhưng DTO kind đóng; service admin-only; thiếu report unique/state/version/revision/approval |
| E03 | [WorkspaceController](../../../src/modules/workspace/workspace.controller.ts), [WorkspaceService.snapshot](../../../src/modules/workspace/workspace.service.ts#L162), [metrics](../../../src/modules/workspace/workspace.metrics.ts) | Có tổng hợp admin theo area, không phải report cuối ca/per-employee/per-shift; snapshot tải nhiều collections |
| E04 | [AuthGuard](../../../src/common/guard/auth.guard.ts), [PermissionGuard](../../../src/crm/permission.guard.ts), [Permission decorator](../../../src/crm/permission.decorator.ts), [UserType](../../../src/common/enum/user-type.enum.ts) | Có JWT/RBAC, ADMIN/SUPER_ADMIN bypass permission; chưa có department ACL; Roles không suy ra hierarchy |
| E05 | [BranchScopeInterceptor](../../../src/common/branch-scope/branch-scope.interceptor.ts), [BranchTransactionService](../../../src/common/branch-scope/branch-transaction.service.ts) | Non-super user có branch transaction; super-admin bypass; ready kiểm toàn bộ entity coverage, nested manager transaction không đổi root isolation |
| E06 | [branch-security.ts](../../../src/database/branch-security.ts), [RLS migration](../../../src/database/migrations/1793491200000-EnforceAdminBranchScope.ts) | 4 RLS policies/bảng + application write guards; installer hiện reset registries/backfill; composite FK bị reject; thêm entity phải đăng ký RLS |
| E07 | [BaseEntity](../../../src/common/sql/base.entity.ts), [entities registry](../../../src/modules/entities.ts), [AppModule](../../../src/app.module.ts), [DataSource](../../../src/database/data-source.ts) | Dùng UUID/audit/scope base; synchronize=false; feature module có thể ngoài CRM_MODULES nhưng entity vẫn phải vào CRM_ENTITIES |
| E08 | [StudentEntity](../../../src/modules/student/student.entity.ts), [Sale helper](../../../src/modules/student/student-sale.helper.ts), [PotentialCandidateService](../../../src/modules/potential-candidate/potential-candidate.service.ts) | Candidate/khách hàng nghiệp vụ dùng student và guardian; Sale assignment là user.id hiện tại, không phải creator/historical attribution |
| E09 | [CandidateAppointmentEntity](../../../src/modules/candidate-appointment/candidate-appointment.entity.ts), [service](../../../src/modules/candidate-appointment/candidate-appointment.service.ts) | Có createdAt/createdBy và scheduledAt; không có completedAt; create handler hiện không ghi assignedStaffId dù entity có column |
| E10 | [PaymentEntity](../../../src/modules/payment/payment.entity.ts), [EnrollmentEntity](../../../src/modules/enrollment/enrollment.entity.ts), [CrmService.recalculateFinance](../../../src/crm/crm.service.ts#L1101) | paidAt/enrolledAt chỉ date; money bigint; successful payment khác snapshot finance total; thiếu event timeline chính xác theo ca |
| E11 | [CrmDashboardService](../../../src/modules/dashboard/crm-dashboard.service.ts), [DashboardController](../../../src/modules/dashboard/dashboard.controller.ts) | Dashboard CRM theo assignedSale hiện tại và trial hiện tại, không phải lịch sử KPI theo shift |
| E12 | [AuditLogEntity](../../../src/modules/audit-log/audit-log.entity.ts), [WorkspaceService](../../../src/modules/workspace/workspace.service.ts), [AuditLogController](../../../src/modules/audit-log/audit-log.controller.ts) | Có audit JSONB và workflow audit trong transaction; audit vẫn có generic CRUD, FK actor CASCADE, không đủ làm immutable report archive |
| E13 | [NotificationEntity](../../../src/modules/notification/notification.entity.ts), [WorkspaceService.notify/readNotifications](../../../src/modules/workspace/workspace.service.ts), [WorkspaceController](../../../src/modules/workspace/workspace.controller.ts) | Có in-app notification và read user-owned; notify là admin workflow chọn target, không nên gọi vòng HTTP từ report service |
| E14 | [RealtimeEvents](../../../src/realtime/realtime-events.service.ts), [ResourceChangesInterceptor](../../../src/realtime/resource-changes.interceptor.ts), [UpdatesGateway](../../../src/realtime/updates.gateway.ts) | Có bus resource invalidation, regex chấp nhận shift-report; whitelist interceptor chưa có feature, branch event lấy identity có thể không khớp selected branch của super-admin |
| E15 | [CrmSeedService](../../../src/crm/crm-seed.service.ts), [CRM_RESOURCES](../../../src/crm/crm.resources.ts), [SystemSettingsService](../../../src/modules/system-settings/system-settings.service.ts) | Startup chỉ seed resource×4; chưa có action submit/review/readDepartment; settings nhận permission IDs nhưng modules list chỉ CRM_RESOURCES |
| E16 | [LessonPlanService](../../../src/modules/portal/lesson-plan.service.ts), [ElearningService](../../../src/modules/portal/elearning.service.ts), [StudentOperationsService](../../../src/modules/student/student-operations.service.ts) | Có pattern revision/optimistic checks, snapshot publication, pessimistic locks và audit; reuse pattern, không reuse portal_record cho staff report |
| E17 | [Pagination DTO](../../../src/common/dto/pagination.dto.ts), [main.ts](../../../src/main.ts), [SuccessResponseInterceptor](../../../src/common/interceptors/success-response.interceptor.ts), [AllExceptionsFilter](../../../src/common/filter/all-exceptions.filter.ts) | Reuse validation, page/size, success/error envelope; không tạo response framework khác |
| E18 | [AuthService.resolveUserType](../../../src/modules/auth/auth.service.ts#L275), [SettingsEmployeeDto](../../../src/modules/system-settings/system-settings.dto.ts) | Auth chỉ chấp nhận enum UserType hiện hữu; Settings chỉ nhận ADMIN/TEACHER/KINH_DOANH. CSKH department không tự đồng nghĩa account có staff.type được login |

## 3. Requirement → capability mapping

| Requirement | Module/table/service/API hiện có | Permission/flow hiện có | Loại | Quyết định |
|---|---|---|---|---|
| Ngày/ca/nhân viên | staff/user/department, schedule; E01/E07 | Auth + branch scope | REUSE + CREATE | Reuse identity; ca report riêng trong template; schedule là lịch lớp, không tái dùng làm employee shift |
| Draft/update/submit | Workspace records CRUD; E02/E16 | Workspace admin-only, không owner state machine | CREATE | ShiftReportModule và report aggregate riêng; không mở rộng workspace generic thành staff report writable |
| Task/result | Workspace content JSONB; E02 | Không có task engine phù hợp đã xác minh | CREATE | Task array trong report draft/snapshot, không thêm task table |
| KPI bộ phận | department, workspace staff-kpi, metrics; E01/E02/E03 | staff-kpi admin data entry | REUSE + CREATE | Reuse department/metric sources, tạo schema KPI template và report observations; không overwrite staff-kpi |
| Manual + auto KPI | Dashboard/Payment/Student/Care; E08–E11 | Dataset scope khác report | EXTEND + UNKNOWN | Adapter typed theo metric, không gọi dashboard HTTP hoặc đọc toàn workspace; missing event = manual/unsupported |
| Follow-up khách hàng | student/guardian/care, candidate appointment; E02/E08/E09 | Sale ownership + student.read theo domain | REUSE + CREATE | Reference hiện có + snapshot tối thiểu, manual subject nếu chưa vào CRM; không tự ghi care |
| Bàn giao | notification/JSONB; E13 | Có notify, chưa có acknowledgement workflow | REUSE + CREATE | Report handover items + inbox projection + notification hint; chưa cần transfer table |
| Kế hoạch ca sau | Chưa có plan staff theo shift | — | CREATE | JSONB nextShiftPlan có date/shift/items, không tạo planning table |
| End-shift assessment | staff-kpi JSONB, portal feedback; E02/E16 | Portal teacher/student khác audience | CREATE | Rubric template + self/reviewer assessment; không reuse portal feedback API |
| Leader review | Role/permission/staff.departmentId; E01/E04/E15 | Chưa có Leader/department approval | REUSE + EXTEND + CREATE | Reuse RBAC; thêm permission + scoped feature policy + state transitions |
| Login CSKH/các bộ phận khác | Auth/Settings; E18 | Staff.type allowlist chưa có CSKH/generic STAFF | UNKNOWN / EXTEND nếu cần | Kiểm account thực tế; không gán giả KINH_DOANH hoặc cấp ADMIN để dùng report; compatibility Auth là gate riêng trước rollout |
| Stats | SQL aggregate/dashboard; E03/E11 | Dashboard permissions không đủ suy ra report visibility | EXTEND | Read service tổng hợp frozen approved revisions theo scope; không dựng analytics stack |
| Multiple templates | Department/JSONB/version pattern; E01/E16 | Chưa có report template | CREATE | Versioned template rows, branch/department-scoped; published definition immutable |
| History | audit_log + JSONB; E12 | Generic audit có thể bị xóa/sửa | REUSE + CREATE | Audit để tracking; submission revision table mới là archive domain |
| Realtime | E14 | Branch/user rooms | REUSE + EXTEND | Dùng bus với publisher explicit scope trong transaction; không tạo socket gateway mới |

## 4. KPI source feasibility và attribution

Tất cả metric dưới đây là đề xuất adapter **chưa triển khai**. `ownerUserId` lấy qua linked user, `ownerStaffId` qua staff; không tráo hai ID.

| Metric key đề xuất | Source / predicate hợp lệ | Unit | Khả năng | Điều không được suy ra |
|---|---|---|---|---|
| crm.students_created.v1 | student.created_by=ownerUserId, created_at trong ca, scope_branch_id=report branch; không lọc current status | count | EXTEND: có đủ field | Không gọi là lead conversion/new trial leads; student có thể đã đổi status |
| crm.appointment_records_created.v1 | candidate_appointment.created_by=ownerUserId, created_at trong ca, cùng branch | count | EXTEND | Không phải số khách đến/appointment hoàn tất trong ca |
| crm.care_records_created.v1 | crm_workspace_record.kind=care, created_by=ownerUserId, created_at trong ca, cùng branch | count | EXTEND | Care writer hiện admin-only; với CSKH source chưa phát sinh có thể 0 hợp lệ, không chứng minh CSKH không làm việc |
| crm.successful_payment_records_created.v1 | payment.created_by=ownerUserId, created_at trong ca, status hiện tại successful; join transaction cùng branch | count | EXTEND | Không gọi là số payment chuyển successful trong ca vì thiếu status-change timestamp |
| crm.successful_payment_amount_recorded.v1 | Cùng predicate payment ở trên, SUM(amount)::numeric serialized string | VND | EXTEND | Không phải cash thực thu/commission Sale theo ca; collector có thể khác người nhập |
| calls_made / consultations_done / complaints_resolved | Không tìm thấy call/activity/resolution event có actor + occurredAt | count | UNKNOWN → MANUAL | Không đếm appointment/care như phone call hoặc resolution |
| actual_cash_collected_in_shift | paidAt chỉ date, collectorId optional | VND | UNKNOWN → MANUAL | Không chia đều tiền một ngày cho ca; không dùng createdAt thay actual paid time |
| enrollments_converted_in_shift | enrolledAt date, thiếu conversion event/attribution history đầy đủ | count | UNKNOWN → MANUAL | Không dùng current student.status hoặc Sale hiện tại để dựng lịch sử conversion |
| leads_assigned_at_shift_end | assignedSaleUserId là current value, không có assignment event history đủ | count | UNKNOWN | Có thể cung cấp current portfolio context, không coi là KPI lịch sử theo ca |

Source records có thể bị hard-delete và status có thể đổi trước lúc submit. V1 lưu **observation hiện tại lọc theo thời gian tạo record**, không khôi phục trạng thái DB ở thời điểm cuối ca. Mọi snapshot lưu observationAt và semantic này. Nếu nghiệp vụ yêu cầu actual occurrence, cần event model trong task CRM riêng; không tự tạo event history giả trong feature report.

## 5. Tại sao không dùng toàn bộ Workspace hoặc AuditLog làm report

1. Workspace kind whitelist chưa cho shift-report/template; các thao tác admin-only và field validation không đủ ownership/state/revision (E02).
2. Thêm kind không giải quyết unique employee/date/shift hoặc department query index. JSONB dùng được cho section payload, nhưng header/state/index phải rõ để bảo vệ và query.
3. audit_log có actor CASCADE và generic CRUD (E12). Không đủ làm durable immutable snapshot lịch sử submission; domain revision mới tránh phụ thuộc audit retention.
4. portal_record.report gắn class/schedule và Teacher/Student scope, khác nhân viên/bộ phận; reuse sẽ trộn ownership model (E16).
5. `staff-kpi` là dữ liệu KPI nghiệp vụ đang có; report chỉ tham chiếu/tổng hợp khi schema đủ, không chuyển nó thành report hoặc ghi duplicate CRM care/attendance.

## 6. Reuse/extend/create summary

- **REUSE:** staff/user/department/branch, student/guardian, payment/appointment/care làm source, JWT/Permission, branch transactions, BaseEntity/Pagination/response envelope, audit_log, notification và PostgreSQL event bus.
- **EXTEND:** feature permissions seed/catalog hiển thị settings; policy department/owner; đăng ký entity/RLS incremental; aggregate adapters có window/actor; notification read-only consumers và event handling không đổi contract.
- **CREATE:** 3 domain tables được khuyến nghị; một ShiftReportModule có 2 controller và các service nội bộ; DTO/state machine/template validators/revision snapshots/stats và handover projection.
- **UNKNOWN:** effective DB schema/RLS, department staffing, actual shifts/Leader delegation, KPI definitions/event availability ngoài repo và acknowledgement/reopen requirements.

## 7. Tác động dữ liệu và tương thích

Không migrate workspace staff-kpi/care/attendance thành shift reports; chưa có mapping ngữ nghĩa đáng tin. Không seed report lịch sử hoặc số KPI mặc định. Không thay existing CRM route hoặc UserType. Các FK RESTRICT được đề xuất bảo vệ lịch sử nhưng có thể chặn hard-delete staff/user/department/branch đã có report; phải review lỗi/retention workflow trước rollout, xem DATABASE_DESIGN.md.
