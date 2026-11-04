# Shift Report — Backend Design

Trạng thái: **đề xuất implementation, chưa có source feature**. Ngày: 04/11/2026. Schema: [DATABASE_DESIGN](DATABASE_DESIGN.md); endpoint/DTO: [API_CONTRACT](API_CONTRACT.md); bằng chứng hiện hữu: [GAP_ANALYSIS](GAP_ANALYSIS.md#evidence).

## 1. Module và cấu trúc dự kiến

Một `ShiftReportModule` ở `src/modules/shift-report/`, import vào AppModule, không thêm 3 bảng vào generator/CRM_RESOURCES. Cùng module sở hữu report/template/revision và policy vì dùng chung workflow/tenant boundary; không tách microservice hoặc approval framework.

```text
src/modules/shift-report/                   # dự kiến, chưa tạo
  shift-report.module.ts
  shift-report.controller.ts
  shift-report-template.controller.ts
  shift-report.service.ts
  shift-report-template.service.ts
  shift-report-policy.service.ts
  shift-report-kpi.service.ts
  shift-report-query.service.ts
  shift-report.entity.ts
  shift-report-template.entity.ts
  shift-report-revision.entity.ts
  shift-report.enum.ts
  shift-report.types.ts
  shift-report.validation.ts
  shift-report-snapshot.ts
  shift-report-metrics.ts
  dto/                                     # các DTO ở API_CONTRACT
```

`TypeOrmModule.forFeature` đăng ký 3 entity của module; tất cả 3 vào CRM_ENTITIES để DataSource/CLI/RLS coverage thấy được. Repository/EntityManager dùng convention hiện tại, không thêm repository abstraction chỉ để bọc CRUD. Module không cần import toàn bộ Workspace/Dashboard; không gọi service bằng `new` hoặc vòng HTTP.

Bằng chứng pattern thực tế: [AppModule](../../../src/app.module.ts), [entities registry](../../../src/modules/entities.ts), [StudentOperationsService](../../../src/modules/student/student-operations.service.ts), [WorkspaceModule](../../../src/modules/workspace/workspace.module.ts). [MODULE_PATTERN](../../../MODULE_PATTERN.md) là hướng dẫn naming, không phải lý do đưa workflow vào generic generator.

## 2. Service responsibility

| Component đề xuất | Trách nhiệm | Reuse / không reuse |
|---|---|---|
| ShiftReportController | options/list/detail/draft/KPI preview/submit/revision/review/statistics/handover routes | Global Auth/Permission, User decorator, DTO validation, ParseUUIDPipe và envelope |
| ShiftReportTemplateController | list/get/create version/edit draft/publish/retire template | Cùng RBAC, department policy; không generic DELETE |
| ShiftReportService | Create/update draft, state transitions, version/key replay, snapshot/audit/notification/event transaction | DataSource.transaction và locks theo StudentOperations; không gọi CrmService.create vì report không là CRM resource |
| ShiftReportTemplateService | Version allocation, definition validation, publication/immutability | Reuse pattern pin/version từ LessonPlan/Elearning; không dùng portal owner/class model |
| ShiftReportPolicyService | Resolve authenticated staff, branch selection, permission set, own/department/branch visibility, no-self-review, reference/recipient checks | Reuse PermissionGuard coarse gate và join RBAC hiện có; feature object policy mới, không sửa global permission semantics |
| ShiftReportKpiService | Typed metric registry, preview và submit observations qua một scoped SQL statement | Existing entity sources, typed parameters; không gọi Dashboard/Workspace snapshot admin API |
| ShiftReportQueryService | Scoped paginated projections, revisions, inbox, statistics từ snapshots | Pagination DTO/SQL aggregation; không hydrate entire branch dataset |
| Pure validation/snapshot helpers | Payload shape, decimal strings, canonical serialization/hash, rubric/shift rules | Local helpers có input/output rõ; chưa cần shared framework hoặc package mới |

## 3. Permission catalog đề xuất

9 permission codes mới, được seed như data khi triển khai; không phải đã tồn tại:

| Code | Coarse gate | Additional service rule |
|---|---|---|
| shiftReport.read | List/detail/revisions/options/inbox/statistics | Default own; extra scope có permission riêng; chỉ staff |
| shiftReport.create | Create | Subject luôn staff/user hiện tại, department hợp lệ và template đúng department |
| shiftReport.update | Patch draft | Owner user+staff, trạng thái draft/changes_requested |
| shiftReport.submit | Submit/resubmit | Owner user+staff, hết ca, valid snapshot, version/state |
| shiftReport.review | Review revision | Non-admin còn cần readDepartment, same current department; không tự duyệt; current pending revision |
| shiftReport.readDepartment | Scope department | Current actor department = report.department_id và cùng branch |
| shiftReport.readBranch | Scope branch | Chỉ mở read đã submit, không mở review ngoài department cho non-admin |
| shiftReportTemplate.read | Read available template | Own-department published; historical pinned version nếu được đọc report; quản trị có scope tương ứng |
| shiftReportTemplate.manage | Create/edit/publish/retire | Non-admin chỉ department hiện tại; admin trong selected branch |

ADMIN/SUPER_ADMIN hiện bypass `PermissionGuard`; service vẫn luôn kiểm branch/actor/no-self-review/state. Non-admin gọi review cần permission action và department scope; readBranch không tự biến thành reviewBranch. Base `read` dùng cho read endpoints; create/update/submit chỉ cần action permission và owner policy, không bắt có read để hoàn thành write nếu role được cấu hình thiếu read. Role khuyến nghị cho employee vẫn có đủ read/create/update/submit/template.read; reviewer thêm readDepartment/review.

Nguồn: [PermissionGuard](../../../src/crm/permission.guard.ts), [permission decorator](../../../src/crm/permission.decorator.ts), [role/permission links](../../../src/modules/role-permission/role-permission.entity.ts). PermissionGuard chỉ đọc một permission metadata, vì vậy các điều kiện nhiều permission thuộc service policy, không chồng nhiều decorator rồi tưởng tất cả được AND.

### Seed và Settings integration

[CrmSeedService](../../../src/crm/crm-seed.service.ts) hiện chỉ seed CRM_RESOURCES×4. Đề xuất thêm feature permission definitions riêng và dùng cùng data seed/upsert path; migration seed permission IDs/codes cho environment hiện hữu. Không đưa shiftReport vào registry để “có seed” rồi mở CRUD bypass workflow.

[SystemSettingsService.snapshot](../../../src/modules/system-settings/system-settings.service.ts) đã trả permission rows; role API nhận permissionIds. Phần `modules` chỉ lấy CRM_RESOURCES nên cần mở rộng danh mục nhóm hiển thị feature mà không đổi CRUD registry. Không tự gán report role cho mọi account; admin phân quyền qua workflow hiện có. Không tạo `UserType.LEADER` hoặc thêm leader boolean trên staff chỉ để approve.

### Giới hạn đăng nhập CSKH/các bộ phận khác

[AuthService.resolveUserType](../../../src/modules/auth/auth.service.ts#L275) chỉ chấp nhận UserType đã khai báo; [SettingsEmployeeDto](../../../src/modules/system-settings/system-settings.dto.ts) chỉ nhận ADMIN/TEACHER/KINH_DOANH. `department=CSKH` có thể khác `staff.type`; không mặc định mọi CSKH hiện login được. Feature hỗ trợ template theo mọi department cho account staff đã authenticate hợp lệ. Trước rollout CSKH cần kiểm account/type thực tế. Nếu chưa có generic staff identity phù hợp, phải review riêng thay đổi mapping/type trong Auth/Settings và consumer liên quan; **không gán giả KINH_DOANH hoặc cấp ADMIN để vượt login**. Đây là UNKNOWN/gate triển khai, không bị che bằng report policy mới.

## 4. Object-level authorization

| Operation | Rule bắt buộc |
|---|---|
| Resolve actor | User active, linked staff active/chưa deleted; AuthGuard hiện hữu vẫn là authentication chính |
| Resolve branch non-super | Lấy JWT/linked staff branch đã verify; query branchId nếu có phải bằng nó; không tin body |
| Resolve branch super-admin | Query branchId bắt buộc trên mọi route feature; chọn active branch; không tự dùng home branch cho report thuộc branch khác |
| Create | Chỉ chính mình; selected branch phải bằng linked staff.branchId cả với super-admin; department không null và accessible; template branch/department khớp |
| Read own | Cùng owner_user_id và owner_staff_id; branch hiện được phép; xem draft và revisions của mình |
| Read department/branch | Scope được cấp và matched report dimensions; chỉ report có submission_no>0; detail projection không trả draft_payload của người khác |
| Read older revision | Kiểm parent report trước, revision.report_id/scope đúng; không đọc revision bằng UUID đơn độc |
| Update/submit | Owner + action + state; owner chuyển department không đổi department lịch sử của report, owner chuyển branch không còn truy cập cross-branch |
| Review | Current report submitted, revision_no hiện hành, pending; no self theo userId **hoặc staffId**; non-admin current department matched; admin selected branch matched |
| Template historical read | Được đọc parent report thì được đọc pinned template snapshot/version phục vụ report đó; không mở các template department khác |
| Handover inbox | Current recipient staff/department, cùng branch; chỉ handover projection từ submitted revision, không kế thừa toàn quyền xem parent |

Query scope được build server-side rồi AND với filter; `staffId`, `departmentId`, `scope`, `branchId` không bao giờ tự mở thêm quyền. Record outside visible scope trả 404; yêu cầu scope rộng không được cấp trả 403. Không dùng `[findOne(id), check later]` rồi log/trả dữ liệu trước authorization.

**RLS không thay own/department policy.** Source policies chỉ tenant-level; non-admin cùng branch có thể bị lộ report nếu service quên điều kiện subject/department. `RolesGuard` không có Leader enum và không đủ giải quyết điều này. E04/E05/E06.

### Customer và recipient resolution

- Follow-up `subject.kind=student` kiểm branch và quyền đọc domain `student.read`; với KINH_DOANH thêm assignedSaleUserId của actor cho reference mới, theo hướng explicit ownership E08. Guardian phải thuộc đúng student.
- CSKH có student.read chỉ được reference trong branch; policy department/customer assignment hiện chưa có trong source nên không tự bịa thêm hierarchy. Nếu yêu cầu CSKH own portfolio, chốt trước khi code.
- `subject.kind=manual` không tự tạo Student/Candidate; lưu label tối thiểu. Không gắn manual label để service tự tìm/match mơ hồ theo tên/số điện thoại.
- Handover recipient là active staff hoặc department accessible cùng branch; explicit staff target phải có account active và shiftReport.read để đọc inbox. Department target có thể chưa có recipient account đủ quyền; lưu item với warning `NO_HANDOVER_RECIPIENT_CONFIGURED`, inbox vẫn là authoritative list khi người thuộc department được cấp quyền; không báo email đã gửi.
- GET handover-targets chỉ trả id/code/name tối thiểu để chọn; không trả employee phone/email, salary hoặc full staff snapshot. Có pagination/search theo purpose feature.

## 5. Transaction và concurrency

Non-super HTTP đã được BranchScopeInterceptor bao transaction; feature dùng DataSource.transaction/manager để gom domain writes, chịu nested savepoint hiện hữu. SUPER_ADMIN không có outer transaction; mỗi command phải tự dùng DataSource.transaction với explicit branch predicates/validation. Dùng callback manager của TypeORM; BaseService.runInTransaction hiện truyền callback manager đúng transaction.

Global SUPER_ADMIN user/staff rows có thể scope null. Không tự gọi BranchTransactionService.run(selectedBranch) cho super-admin rồi giả actor FK luôn accessible. Giữ unscoped trusted transaction như source, bảo đảm mọi resource query có selected branch và validate references; feature event phải dùng report.scopeBranchId, không lấy token home branch. E05/E06/E14.

Thứ tự lock đề xuất: actor staff → report → current revision. Create lock actor staff và query existing unique business key để serialize tạo report cùng nhân viên; unique constraint vẫn là tuyến cuối. Template publish lock actor staff → department → template rows theo ID. Không giữ lock khi gọi external provider/HTTP; metric adapters v1 chỉ query cùng PostgreSQL.

### Create/update draft

1. Resolve actor/branch và permissions; lock actor staff.
2. Create: kiểm template published/cùng department, derive period/context, validate nhẹ payload; business unique → INSERT status draft/version1.
3. Update: lock scoped owner report, check expectedVersion/state. Replace toàn bộ `draft` object; không merge array theo index. Optional workDate/shiftCode chỉ trước lần submit đầu và rederive context.shift/period; unique conflict trả 409.
4. Tăng version sau update; audit action có ID/change summary, không log full narrative. Payload client không được set status/owner/department/scope/automatic values.

Create retry không cần bảng idempotency: unique staff/date/shift bảo vệ duplicate; response 409 SHIFT_REPORT_EXISTS giữ error envelope hiện hữu. Client lấy lại report qua own list/detail để tìm report đã tạo; không expose ID report của người khác. PATCH stale version trả 409, không silently overwrite.

### Submit/resubmit

1. Resolve actor, parent object policy; lock report, kiểm replay key trước stale-version rejection nếu key đã thành công.
2. Nếu submitRequestId đã tồn tại đúng parent/actor/submittedFromVersion, trả revision cũ với `replayed=true`, không recompute KPI/INSERT/notify lần nữa. Reuse key khác expectedVersion hoặc actor → 409.
3. Với command mới: check expectedVersion, draft/changes_requested, thời gian/hạn nộp, mandatory sections, referenced subjects/recipients và frozen template rules. Pinned retired template vẫn hợp lệ cho report đã tạo; template retired không nhận report mới.
4. Compute automatic metrics server-side, áp explicit fallback/override policy; mandatory AUTO unavailable → 503/422 tùy nguyên nhân; không chuyển thành 0.
5. Build snapshot schemaVersion1, canonical hash, revision_no=submission_no+1; INSERT revision pending và UPDATE root submitted/version+1/submission_no/last_submitted_at.
6. Cùng manager ghi audit, insert-select distinct notifications cho active branch reviewers/branch admins trừ author; thêm thông báo bàn giao riêng cho eligible staff/department recipients có shiftReport.read, trừ author và deduplicate theo loại thông báo/recipient/revision. Notification bàn giao chỉ trỏ inbox, không cấp quyền full report. Không tự notify mọi super-admin global. Nếu không có reviewer phù hợp vẫn submit thành công và trả warning `NO_REVIEWER_CONFIGURED`; dữ liệu nằm review queue của branch admin.
7. Publish resource invalidation qua pg_notify cùng transaction. Bất kỳ DB write lỗi thì rollback toàn bộ; không bắt lỗi row rồi báo submit thành công một phần.

### Review

1. Resolve actor/current department/permission, lock report/revision; kiểm scope trước replay để permission revocation có hiệu lực.
2. Match reviewRequestId đã quyết định trên đúng revision/actor/action/comment/assessment → replay, không gửi thêm notification. Cùng key khác fingerprint → 409. Không dùng key cũ để duyệt revision mới.
3. Với review mới: expectedVersion, submitted/current revision/pending, no-self-review; changes_requested cần comment, assessment đúng rubric.
4. Update một lần review metadata/reviewer snapshot và root status/version+1; audit + notification owner + resource event cùng transaction. Approved không refresh số CRM và không ghi đè selfAssessment.

Mỗi command key scoped theo report và persisted revision; quyết định thứ hai hoặc reviewer đua nhau bị row lock/state/version reject. Snapshot content immutable; review metadata chỉ fill một lần. Không có thêm bảng approval/request ledger v1.

## 6. Hybrid KPI architecture

Registry chỉ nhận metric key/adapter version được deploy. Template không chứa executable SQL/JavaScript/formula do người dùng nhập. Automatic input dùng report owner/period/branch, không nhận arbitrary actor từ client.

Giữ adapter version còn được published/retired template pin bởi report chưa hoàn tất; không xóa implementation v1 rồi làm draft cũ không submit được khi deploy v2. Khi cần ngừng adapter, phải có compatibility/fallback được review và thông báo rõ, không tính metric cũ bằng definition mới cùng key.

| Mode | Draft input | Submit behavior |
|---|---|---|
| MANUAL | value decimal string | Validate range/unit rồi snapshot effective=manual |
| AUTO | Không nhận actual value | Server query; failure/unavailable không tạo observation 0; mandatory source failure chặn submit |
| HYBRID | Optional manual value + override/fallback reason | Nếu muốn dùng manual phải explicit `selection=manual`, template cho phép; giữ rawAuto nếu có; nếu selection=auto thì server query |

Snapshot KPI có `{key, metricDefinitionHash, mode, unit, target, rawAuto, manual, effective, effectiveSource, reason, observationAt, provenance, availability}`. `metricDefinitionHash` gồm semantic key/version/unit/provider/actor/window/aggregation; không gồm label/target để vẫn tổng hợp được cùng nghĩa qua template trình bày khác. Template.definition_hash vẫn hash toàn definition. Manual + auto không cộng mặc định.

Metric numeric dùng canonical decimal string, server validator theo scale/range; PostgreSQL numeric hoặc fixed-scale BigInt helper tính ratio, không dùng floating-point tiền. Failures giữ code safe, không ghi SQL/credential vào snapshot.

Automatic observations gom một scoped SQL statement (CTE/scalar aggregates) để cùng statement snapshot tại READ COMMITTED, không gọi Promise.all nhiều dashboard queries rồi gọi là point-in-time consistent. Preview là GET không lưu và không khóa số; submit tính lại, kết quả có thể khác preview. Revision read/approve/statistics chỉ đọc snapshot, không tính lại CRM.

## 7. Query, statistics và handover projection

- `ShiftReportQueryService` áp authorized dataset trước pagination/count/aggregation. Select fields cần thiết; page/size từ convention, sort allowlist, không gửi raw orderBy/SQL từ client.
- List: scalar report headers + latest submitted summary; chỉ owner nhận draft summary. Detail: owner có editable draft; reviewer/branch reader chỉ frozen submitted snapshot và decision.
- Stats default status approved; pending/changes_requested chỉ nếu query explicit và actor được thấy. `draft` chỉ own scope. Join đúng revision_no=submission_no; không SUM tất cả history.
- Group dimensions staffId/departmentId/workDate/shiftCode/templateCode/templateVersion; dimensions lấy frozen header, không join staff.departmentId hiện tại để viết lại lịch sử.
- KPI group theo key+unit+metricDefinitionHash; count/money có aggregation=sum mới cộng; ratio/percent không tự sum. Target=0 thì achievement=null, missing/unavailable tách khỏi valid zero; báo sampleCount. Không tính số người thiếu report vì chưa có shift roster.
- Handover inbox query JSONB latest submitted revision, filter đúng recipient staff/department và target day/shift. Report changes_requested vẫn có last submitted snapshot nhưng item gắn reviewStatus=changes_requested; consumer biết chưa duyệt. Khi resubmit, latest inbox chuyển sang revision mới; referenced revision cũ vẫn đọc được theo quyền của parent, không sửa lịch sử.
- Inbox chỉ trả reportId/revisionId/itemId, sender label, target, instructions/priority/date/shift và reviewStatus. Không tự include followUps/KPI/selfAssessment hoặc CRM customer display data. Link CRM nếu có chỉ ID; đọc chi tiết vẫn đi qua CRM API authorization.
- Không có ack/complete status trên handover; không báo đã nhận việc từ việc notification read.

## 8. Notifications và realtime

Reuse NotificationEntity và existing `/workspace/notifications`/read endpoints cho account. Không gọi Workspace.notify vì admin-only và không cùng domain transaction. Feature insert notification qua manager, nội dung không chứa report details/PII; frontend target path dự kiến cần thống nhất ở task FE riêng.

Reuse channel `RESOURCE_CHANGES_CHANNEL` và UpdatesGateway; feature helper gọi manager.query(pg_notify) với `{resource:'shift-report',branchId:<report scope>}` hoặc `shift-report-template`. **Không chỉ thêm prefix vào ResourceChangesInterceptor whitelist:** interceptor hiện lấy branchId của JWT; có thể sai selected branch khi SUPER_ADMIN review cross-branch. V1 publisher explicit scope nằm trong feature command transaction, không double-publish qua interceptor. GET preview không publish.

Không tạo gateway/socket room mới, queue, Redis hoặc outbox table cho best-effort invalidation. NOTIFY không durable; stored report/notification là dữ liệu chuẩn và client phải refetch sau reconnect. Không gửi report content hoặc reviewer decision reason vào branch broadcast. E13/E14.

## 9. Validation và lỗi

ValidationPipe hiện transform/whitelist/forbidNonWhitelisted; dùng nested DTO + ValidateNested/Type, không để content là IsObject duy nhất như workspace. Identity/state/period/KPI auto fields server-owned phải bị reject nếu client gửi.

Validation 2 tầng: draft structural/bounds + submit completeness theo pinned template. UUID unique item IDs, task status/reason, due dates, recipient XOR và subject XOR, typed KPI values, allowed metric keys/mode/target và same-branch references đều phải kiểm.

Dùng Nest exceptions + existing AllExceptionsFilter; message có mã nghiệp vụ ổn định trong prefix và details DTO được map mà không thay global error shape. Mapping cụ thể trong API_CONTRACT. RLS 42501 hiện map403; feature map23505→409,23503→409 thông điệp an toàn cho FK retention. Không trả raw QueryFailedError.message. E17.

## 10. Những thay đổi tích hợp cần làm trong task code sau review

AppModule import; CRM_ENTITIES thêm 3 entity; migration DDL/RLS incremental + permission seed; feature permission catalog cho bootstrap/settings; DTO/service/controller tests. Không thay existing business data flow, không mở generic report CRUD. Nếu CSKH account type không được Auth/Settings hỗ trợ thì tách compatibility change có test riêng trước khi bật cho department đó. Các phase và regression gate ở IMPLEMENTATION_PLAN.md.

## Implementation delta — Phase 1

Chỉ [ShiftReportModule](../../../src/modules/shift-report/shift-report.module.ts) với TypeOrmModule.forFeature(3 entity) được import AppModule, chưa có controller/provider nghiệp vụ. Không thêm CRM_RESOURCES/CRM_ENTITY_MAP cho report. BaseEntity giữ đúng 5 audit fields, scope legacy qua BranchScopedEntity; metadata mới dùng strict base riêng. Snapshot/header consistency và immutability do migration guard hỗ trợ, không thay thế object policy/service validation. Phase 3 phải ghi child trước header trong cùng transaction; review replay so fingerprint/expectedVersion đã lưu trước khi kiểm pending của command mới. [Source, test và rollout gates](PHASE_1_IMPLEMENTATION.md).
