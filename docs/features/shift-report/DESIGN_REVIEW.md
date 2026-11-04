# Shift Report — Final Design Review

Ngày review: 04/11/2026. **Kết luận: NEEDS_REVISION.** Mô hình **3 bảng mới** phù hợp; chưa nên triển khai toàn bộ feature theo bản thiết kế hiện tại vì còn một rủi ro fresh migration replay, một mâu thuẫn retry contract và các khoảng trống concurrency/privacy/query policy cần đóng.

Đây là review source/design, không phải xác nhận implementation hoặc production. Chưa có code Shift Report, chưa tạo/chạy migration, không thay database. Tài liệu này ghi đề xuất chỉnh sửa cụ thể cho 6 bản thiết kế; không coi các đề xuất đã được áp dụng vào chúng.

## Phạm vi và bằng chứng

Đã đọc toàn bộ [REQUIREMENTS](REQUIREMENTS.md), [GAP_ANALYSIS](GAP_ANALYSIS.md), [DATABASE_DESIGN](DATABASE_DESIGN.md), [BACKEND_DESIGN](BACKEND_DESIGN.md), [API_CONTRACT](API_CONTRACT.md) và [IMPLEMENTATION_PLAN](IMPLEMENTATION_PLAN.md). Đối chiếu System Overview, Architecture, Database Schema, Authorization, Reusability Map, Integrations, Verification, các inventory module/API/DTO và Business Flows theo domain liên quan. Nguồn gốc: [root ERD](../../../ERD_Di_Ichi_CRM.md), [common_overview](../../../common_overview.md).

Ưu tiên source khi tài liệu thiếu chi tiết pipeline/migration. Không có `.env` và không có đủ DB target trong execution environment nên không kết nối DB suy đoán. Các kết luận về schema/permission/state dưới đây là từ source/migration/design; chưa query schema deployed, effective DB role hoặc staffing thực tế.

## 1. Danh sách bảng sẽ tạo mới

| Bảng đề xuất | Cần thiết? | Vì sao bảng hiện tại chưa đáp ứng | FK / JSONB / snapshot |
|---|---|---|---|
| shift_report_template | Có | Chưa có template department/version/publication. Workspace record chỉ có kind/name/status/content; không có immutable definition và version constraints | FK department/branch hiện có. JSONB chứa shifts/sections/KPI/rubric; một row là một version, không tạo template_field/template_version riêng |
| shift_report | Có | Cần identity nhân viên/ngày/ca, owner/department scope, unique business key, optimistic version và lifecycle. Workspace/care/staff-kpi không có invariant đó | FK staff/user/department/template; scalar header cho query/ACL; draft sections JSONB |
| shift_report_revision | Có | AuditLog có generic CRUD và actor FK CASCADE, không đủ làm authoritative submission archive. Gộp lịch sử vào report JSONB làm row lớn và khó bảo vệ từng bản | Một row mỗi lần submit; frozen content/context/template/KPI/provenance JSONB; một quyết định review trên row, không cần approval table riêng |

Bằng chứng: [WorkspaceRecordEntity](../../../src/modules/workspace/workspace-record.entity.ts), [WorkspaceService.saveRecord](../../../src/modules/workspace/workspace.service.ts#L256), [Workspace DTO](../../../src/modules/workspace/workspace.dto.ts), [AuditLogEntity](../../../src/modules/audit-log/audit-log.entity.ts), [AuditLogController](../../../src/modules/audit-log/audit-log.controller.ts).

**Giữ 3 bảng, không giảm còn 2 chỉ để giảm số lượng.** Report header, versioned template và immutable submission có lifecycle khác nhau. Snapshot trên revision là dữ liệu lịch sử có chủ đích, không trùng nghiệp vụ với source CRM hoặc audit log.

### Kiểm tra constraints và lịch sử

- Unique `(scope_branch_id, owner_staff_id, work_date, shift_code)` hợp lý cho business key đã định nghĩa; không thêm template_id để lách unique. Governance/overlap của shiftCode còn cần chốt ở DR-07.
- Template unique family/version và partial unique published/family phù hợp. lockVersion phải tách với definition version; cần thống nhất câu chữ API về thời điểm allocate version: khi tạo row, không tăng version của cùng row lúc publish.
- Revision unique `(report_id, revision_no)` và `(report_id, submit_request_id)` hợp lý. Review key/fingerprint cần bổ sung rõ ở DR-02; không cần bảng idempotency thứ tư.
- FK đơn + NOT NULL scope + reference_rule/service checks phù hợp installer hiện có; không tự thêm composite FK vì [installer](../../../src/database/branch-security.ts#L20) đang reject composite FK.
- RESTRICT cho report/template/revision và parent identities bảo vệ archive. Nó có thể chặn hard-delete parent qua CRM, phải xử lý có chủ đích; không đổi thành CASCADE để tránh lỗi delete.
- Snapshot phải chứa nhãn identity/template, resolved KPI, manual override/provenance và nội dung; revision read/approve không join current CRM để thay giá trị lịch sử. Hash chỉ là checksum, không phải chữ ký số.
- Dùng application integrity subscriber và review-metadata update một lần. Header status/submission counter và revision phải luôn cập nhật trong cùng transaction; thêm test invariant, không chỉ test happy path service mock.

Không tạo report_task/report_kpi/report_follow_up/report_handover/report_next_plan/report_assessment/report_approval trong v1: các section bị giới hạn kích thước và chưa có lifecycle độc lập. Chỉ cân nhắc tách khi có acknowledgement/work-item execution hoặc workload analytics đã đo; không cần bảng mới để khắc phục các findings dưới đây.

## 2. Danh sách bảng hiện có được tái sử dụng

| Bảng hiện hữu | Mục đích reuse | Boundary |
|---|---|---|
| branch, department, staff, user | Tenant, subject employee, department và identity | Department nullable; không suy department/Leader từ staff.type/name |
| role, permission, user_role, role_permission | Grant coarse action và scope permission | Không tạo UserType.LEADER; department object policy vẫn phải làm mới |
| student, student_guardian | Reference follow-up khách hàng/học viên và guardian | Kiểm branch/quyền gốc; snapshot label tối thiểu, không tạo customer replica |
| candidate_appointment | Source metric records tạo trong ca | Không coi scheduledAt là completedAt hoặc số khách thực đến |
| payment, finance_transaction | Source count/amount successful payment records | paid_at chỉ date; không tự gọi amount này là actual cash per shift |
| crm_workspace_record | Source care/staff-kpi phù hợp ngữ nghĩa | Không ghi report vào generic kind mới để bypass workflow; không copy care record khi submit |
| audit_log | Tracking action/actor/state/hash | Không dùng làm archive authoritative; không chép full report vào audit |
| notification | In-app notification cho owner/reviewer/recipient | Không phải delivery acknowledgement; không cấp quyền đọc parent report |
| branch_security.protected_table, branch_security.reference_rule | Đăng ký 3 bảng và ownership rules mới | Đây là metadata RLS hiện hữu, không tạo security registry song song |

`enrollment` có thể là nguồn tham chiếu/nghiên cứu KPI, nhưng chưa bật automatic conversion theo ca vì enrolled_at là date. Không có cơ sở tạo call log/conversion history giả chỉ để hoàn tất automatic KPI. [PaymentEntity](../../../src/modules/payment/payment.entity.ts), [EnrollmentEntity](../../../src/modules/enrollment/enrollment.entity.ts).

### Module/component được tái sử dụng

AuthModule/AuthGuard, PermissionGuard và Permission decorator, BranchScopeModule/BranchTransactionService, Staff/Department/UserAccount và RBAC modules, Student/Guardian, CandidateAppointment, Payment/FinanceTransaction, Workspace datasets, AuditLog/Notification và RealtimeModule. BaseEntity, Pagination DTO, ValidationPipe và response/error envelope giữ convention hiện tại.

Reuse **entity/query pattern/pipeline**, không có nghĩa import toàn bộ module hoặc gọi admin-only Workspace/Dashboard service từ staff report. Một ShiftReportModule và 5 service chuyên trách đề xuất chưa trùng capability module hiện có. Không đưa nó vào CRM_RESOURCES để generator tạo generic status PATCH/DELETE. [AppModule](../../../src/app.module.ts), [PermissionGuard](../../../src/crm/permission.guard.ts), [WorkspaceService](../../../src/modules/workspace/workspace.service.ts), [CrmSeedService](../../../src/crm/crm-seed.service.ts).

## 3. Danh sách bảng cần chỉnh sửa

### 3.1 Schema bảng business hiện có

**Không có bảng business cũ nào bắt buộc thêm/sửa/xóa column để thực hiện model v1.** 3 bảng mới chứa report schema. FK mới tham chiếu parent cũ tạo dependency và thay đổi khả năng hard-delete dù không ALTER column parent; không được mô tả “không ảnh hưởng module hiện tại”.

Chưa đề xuất đổi staff.department_id thành NOT NULL trên toàn hệ thống hoặc thêm staff.leader_id. Staff chưa có department bị chặn tạo report, không backfill department theo suy đoán. Nếu CSKH cần authentication type mới thì phải review compatibility Auth/Settings trước; hiện chưa có bằng chứng cần đổi schema staff/user chỉ để chứa type mới.

### 3.2 Dữ liệu/config metadata hiện có cần bổ sung khi triển khai

| Bảng | Thay đổi dự kiến | Schema cũ có cần đổi? |
|---|---|---|
| permission | Upsert 9 feature permission codes đã thiết kế | Không |
| role_permission | Permission grants qua role workflow; seed system role nếu release policy yêu cầu | Không |
| role, user_role | Chỉ khi admin cấu hình custom reviewer role/membership; không tự grant đại trà | Không |
| branch_security.protected_table | Thêm 3 tên bảng sau khi physical table tồn tại | Không; phải giải quyết fresh replay DR-01 |
| branch_security.reference_rule | Thêm FK/ownership rules tương ứng | Không; không reset registry cũ khi upgrade |
| audit_log, notification | Runtime INSERT trong transaction report | Không |

Đây là thay đổi **được thiết kế cho task implementation sau**, chưa ghi row nào trong review này.

### 3.3 Index và integration có thể cần mở rộng

Các KPI query theo scope + created_by + created_at trên student/candidate_appointment/payment/crm_workspace_record có thể cần composite/partial index. Chưa có EXPLAIN hoặc live schema nên **không kết luận DB thiếu index** và không mặc định thêm cả bốn. Profile query kế hoạch, volume và write overhead rồi chốt index có ích.

Source cần xem xét mở rộng: RLS installer/bootstrap integration, permission seed/settings catalog, logging policy và entity registration. Không sửa các file này trong task review. Policy/trigger/function là schema object, không phải bảng business mới.

## 4. Các điểm thiết kế chưa hợp lý

Tổng cộng **8 findings: 1 HIGH, 6 MEDIUM, 1 LOW**. Findings về feature là mâu thuẫn/khoảng trống thiết kế, không phải lỗi runtime đã tái hiện ở một feature chưa được code.

| ID | Mức | Vấn đề | Tài liệu cần sửa |
|---|---|---|---|
| DR-01 | HIGH | Fresh replay RLS cũ nhìn thấy entity tương lai trước khi có table | DATABASE_DESIGN §10; IMPLEMENTATION_PLAN Phase1 |
| DR-02 | MEDIUM | Review contract yêu cầu pending trước replay, trái retry sau success | API_CONTRACT §6; BACKEND_DESIGN Review; DATABASE_DESIGN revision; IMPLEMENTATION_PLAN Phase3 |
| DR-03 | MEDIUM | Giới hạn audit chưa chặn global request/response/error logger ghi report content | REQUIREMENTS privacy; BACKEND_DESIGN logging; IMPLEMENTATION_PLAN regression |
| DR-04 | MEDIUM | Chưa chốt linearization/lock khi create report đua publish/retire template | BACKEND_DESIGN create/template; DATABASE_DESIGN locking; plan Phase2 |
| DR-05 | MEDIUM | Resolver/list có thể tạo N+1 hoặc bounded N queries với 100 items | BACKEND_DESIGN policy/query; IMPLEMENTATION_PLAN performance tests |
| DR-06 | MEDIUM | Superseded handover được hứa nhưng chưa có contract đọc projection lịch sử | REQUIREMENTS handover; API_CONTRACT inbox/origin; BACKEND_DESIGN Query |
| DR-07 | MEDIUM | Stable shift identity và target handover window chưa được enforce/pin rõ | REQUIREMENTS time policy; DATABASE_DESIGN snapshot; API_CONTRACT template/target |
| DR-08 | LOW | Own draft statistics không có revision nhưng contract chưa phân biệt header counts/KPI | API_CONTRACT statistics; BACKEND_DESIGN Query; plan Phase5 |

### DR-01 — Fresh migration replay chưa có đường đi hợp lệ được mô tả

**Bằng chứng:** [EnforceAdminBranchScope migration](../../../src/database/migrations/1793491200000-EnforceAdminBranchScope.ts#L6) truyền mọi `q.connection.entityMetadatas` cho [installBranchSecurity](../../../src/database/branch-security.ts#L17). Installer lặp tên bảng và gọi ALTER TABLE không kiểm table tồn tại. [InitialCrmSchema](../../../src/database/migrations/1760000000000-InitialCrmSchema.ts#L17) chỉ tạo resource trong CRM_RESOURCES; design chủ động không đưa Shift Report vào registry đó.

**Trace:** binary tương lai đăng ký 3 entity → CLI DataSource biết cả 3 → fresh DB chạy migration RLS lịch sử trước migration feature timestamp mới → installer thử ALTER TABLE shift_report* khi table chưa được tạo. Nếu không thay bootstrap path, đường gọi sẽ gặp undefined table; chưa chạy replay để báo lỗi đã tái hiện.

**Vì sao design chưa đủ:** yêu cầu “fresh và upgrade đều pass” cùng “không sửa migration lịch sử” là acceptance criteria, chưa là giải pháp cho dependency/order cụ thể. Chỉ thêm helper incremental trong migration feature sau đó không cứu được migration cũ đã fail trước.

**Đề xuất:** bổ sung explicit migration-order strategy. Phương án ưu tiên cần review: installer dùng ở migration lịch sử chỉ xử lý physical tables hiện hữu, với allowlist/version boundary rõ cho 3 forward-declared tables được defer tới migration feature; thiếu table legacy ngoài allowlist vẫn fail. New feature migration tạo table rồi đăng ký RLS incremental; runtime readiness cuối vẫn bắt buộc bao phủ đầy đủ entity metadata. Không giải quyết bằng cách bỏ coverage check hoặc im lặng skip mọi missing table. Có thể chọn bootstrap strategy khác nếu chứng minh fresh/upgrade tương đương và giữ security boundary.

**Acceptance trước code:** thống nhất cách bootstrap trong hai tài liệu; khi implementation, test fresh DB empty, DB pre-feature đã apply RLS và case cố ý thiếu legacy/feature table. Old/new worker compatibility phải được kiểm tra riêng.

### DR-02 — Thứ tự review replay mâu thuẫn

**Bằng chứng:** [API_CONTRACT §6](API_CONTRACT.md#L182) nói kiểm current pending revision trước replay; [BACKEND_DESIGN Review](BACKEND_DESIGN.md#L132) xử lý key đã quyết định trước state/version của lệnh mới. Revision sau approve/request-changes đã không còn pending; sau resubmit còn không phải current revision nữa.

**Ảnh hưởng:** implementation theo API wording có thể trả409 cho retry một review đã thành công thay vì200 replay, dù requirement hứa idempotency. Đây là lỗi contract, chưa phải bằng chứng double approval runtime.

**Đề xuất thứ tự chuẩn:** authenticate + coarse permission + parent/revision visibility + no-self-review → lock parent/revision → tìm command key và so fingerprint/actor → trả kết quả cũ nếu exact match → chỉ với command mới mới check current submitted/pending/expectedVersion rồi quyết định. Replay không bypass permission đã bị thu hồi.

Để replay expectedVersion/input có nguồn authoritative, đề xuất thêm `reviewed_from_version` và `review_fingerprint` vào **bảng revision mới đang thiết kế**, nullable khi pending và frozen sau decision. Hash canonical gồm actor, parent/revision, expectedVersion, decision, normalized comment/assessment. Có thể dùng persisted normalized fields tương đương nếu đặc tả được đầy đủ; không thêm bảng request ledger.

**Acceptance:** cùng key sau approve trả200, sau changes_requested và sau revision mới vẫn replay kết quả gốc nếu còn quyền; khác input/actor trả409; key mới trên revision cũ trả409; không thêm notification/audit/event khi replay.

### DR-03 — Global logger chưa nằm trong privacy plan

**Bằng chứng:** [RequestLoggerMiddleware](../../../src/common/middleware/request-logger-middleware.ts#L16) ghi body; [ResponseLoggerInterceptor](../../../src/common/interceptors/response-logger.interceptor.ts#L28) ghi response; [AllExceptionsFilter](../../../src/common/filter/all-exceptions.filter.ts#L110) log body khi lỗi. [sanitizeData](../../../src/common/utils/sanitize-data.util.ts) chỉ mask credential field names, không mask draft/snapshot/followUps/review comments. Các logger được đăng ký global ở [main](../../../src/main.ts#L40) và [AppModule](../../../src/app.module.ts#L60).

**Ảnh hưởng:** việc giữ audit event nhỏ không ngăn toàn bộ narrative/PII xuất hiện trong operational logs, kể cả request bị validation/auth reject. Chưa có bằng chứng dữ liệu đã bị lộ ra ngoài; đây là đường ghi log xác minh từ source và rủi ro cho feature mới.

**Đề xuất:** policy log allowlist theo feature route/metadata cho request, response **và exception**: IDs/status/version/count/duration, không body/snapshot/assessment hoặc customer text. Redact query search values ở URL; áp dụng trước authentication cho request logger. Không tắt toàn bộ observability, không chỉ thêm vài field vào audit helper.

**Acceptance:** dùng marker dữ liệu nhạy cảm giả trong request, response và error 400/401/403/409/500; log không chứa marker, còn correlation/record metadata hữu ích. Thêm shared logger regression vào plan vì đây là integration change thực sự.

### DR-04 — Create/publish/retire chưa chốt điểm quyết định template hợp lệ

**Bằng chứng:** [Backend create](BACKEND_DESIGN.md#L113) mới lock actor và kiểm published; template publish lock department/template rows. Partial unique chỉ bảo đảm một published version/family, không tự serialize read check của create với retire.

**Interleaving cần định nghĩa:** create đọc A published → transaction khác retire A/publish B → create commit report pin A. FK vẫn hợp lệ vì A không bị xóa. Có thể chấp nhận nếu business linearize lúc kiểm tra; không thể đồng thời hứa mọi report mới commit sau retire đều dùng published hiện hành mà không có cơ chế.

**Đề xuất:** chọn rõ policy. Khuyến nghị lock row template `FOR SHARE` khi validate create và giữ đến commit; publisher/retire dùng `FOR UPDATE`, thứ tự lock được mô tả nhất quán. Không chỉ dùng FK key-share và nghĩ nó chặn update status. Edit draft report đã pin retired template vẫn được phép theo policy cũ.

**Acceptance:** hai transaction create/retire hoặc create/publish cho kết quả được định nghĩa, không deadlock; client nhận current version hoặc conflict rõ, không tùy timing khó giải thích. Đây là rủi ro concurrency suy ra, chưa chạy test DB.

### DR-05 — Chưa có batch strategy cho nested references

**Bằng chứng:** [API nested DTOs](API_CONTRACT.md#L108) cho tối đa100 task/follow-up/handover; [Backend policy](BACKEND_DESIGN.md#L97) yêu cầu validate customer/guardian/recipient/permission từng bản ghi nhưng chưa nêu batching. [BranchTransactionService](../../../src/common/branch-scope/branch-transaction.service.ts#L75) serialize các query trên cùng runner, nên Promise.all không biến N queries thành parallel DB work.

**Rủi ro:** một resolver gọi findOne/exists/permission lookup cho từng item có thể tạo hàng trăm query/submit. Query/list lấy latest revision hay display name theo từng report cũng có thể N+1. Feature chưa tồn tại nên không nói đã có N+1 runtime.

**Đề xuất:** collect/distinct IDs theo entity kind; batch fetch bằng query scoped, xây Map; đọc permission set của actor một lần trong command context, không cache global. Dùng SQL join/lateral hoặc batch lookup cho paginated headers/revisions; KPI mỗi source aggregate trước khi kết hợp để không nhân số do cross-join rows. Không gọi Workspace.snapshot rồi lọc trong Node.

**Acceptance:** query count phụ thuộc số entity kinds, không tuyến tính theo 1→100 items; test cả ID lặp, missing/cross-branch và unauthorized refs; EXPLAIN trên dữ liệu đại diện trước khi thêm index/fact table.

### DR-06 — Handover history và quyền recipient chưa khép kín

**Bằng chứng:** [Requirements §7](REQUIREMENTS.md#L91) hứa item revision cũ được gắn superseded. [API inbox/origin](API_CONTRACT.md#L237) chỉ query latest inbox và giữ report/revision/item IDs; revision detail lại yêu cầu quyền parent, đúng về privacy.

**Trường hợp thiếu contract:** recipient A nhận item I ở revision1, revision2 xóa/reassign I sang B. Latest inbox của A không còn item; A không có quyền full report để GET revision1. Chỉ giữ ID không cung cấp đường fetch projection lịch sử sau reload hoặc resolve origin item cũ một cách rõ ràng.

**Đề xuất:** mở rộng GET handovers hiện hữu với lookup/history query `{reportId, revisionId, itemId, includeSuperseded}` hoặc contract tương đương. Trả **chỉ item projection** và superseded metadata; authorize trên target của đúng submitted snapshot + branch/current membership policy, không dùng parent-read permission để bypass recipient rule. Origin validation dùng cùng resolver. Không mặc định mở quyền xem full revision và không cần thêm handover table chỉ vì thiếu read contract.

**Acceptance:** A vẫn lookup được item từng giao cho A theo policy đã chốt, không đọc sibling items/report; B không tự xem revision cũ giao A; item absent ở current revision hiển thị superseded; origin reference sau resubmit được xử lý nhất quán. Cần chốt riêng department recipient history khi người dùng chuyển bộ phận.

### DR-07 — Shift code ổn định và target window còn là giả định

**Bằng chứng:** report unique theo shiftCode, trong khi [template API](API_CONTRACT.md#L188) chỉ kiểm code unique/nonoverlap trong từng definition. Nhiều template family/version có thể mô tả cùng ca bằng code khác; handover target chỉ có ngày/code và yêu cầu một published target-department template, chưa xác định version nào nếu có nhiều mẫu.

**Rủi ro:** unique theo code không phát hiện hai report cùng khoảng thời gian với hai code khác nhau; cùng CRM record có thể bị cộng vào nhiều report nếu business không cho overlap. Target shift sau này đổi giờ có thể bị resolve lại khác với bàn giao lịch sử nếu không pin window/version. Không có bằng chứng cần tạo shift master table ngay.

**Đề xuất:** chốt shift identity governance giữa template families; chỉ thay nhãn không tạo alias code cho cùng ca. Nếu v1 cấm report window overlap, service kiểm `[start,end)` cho cùng staff/branch dưới actor lock hiện có, gồm report ngày trước qua nửa đêm và rekey draft. Nếu overlap được phép thì phải nêu cách chống double-count statistics thay vì mặc định sum.

Khi submit handover/next plan, resolve duy nhất target template/version/shift và snapshot target timezone/start/end cùng ID/label cần thiết trong JSONB; không thêm FK/table chỉ cho nested target. Không phụ thuộc future published template để diễn giải lại item cũ.

**Acceptance:** cùng ca khác code/khác family có kết quả được định nghĩa; hai ca sát nhau ở đúng boundary không bị coi overlap; qua nửa đêm được kiểm; target window không đổi khi template mới được publish.

### DR-08 — Draft statistics phải có semantics riêng

**Bằng chứng:** API cho own status=draft, nhưng [Backend statistics](BACKEND_DESIGN.md#L163) gắn aggregate với current revision; draft có submission_no=0 nên chưa có revision.

**Đề xuất:** own draft statistics chỉ đếm/group scalar report headers, `metricTotals=[]`; không lấy live draft KPI rồi trộn vào frozen totals. Non-own không được đếm draft. Queries phải xử lý no-revision bằng header-only/LEFT JOIN phù hợp, không inner join làm report draft biến mất. Template dimensions lấy pinned row/snapshot bằng SQL, không lookup published version mới hoặc N+1.

**Acceptance:** own draft count đúng, không trả KPI draft như approved data; status approved chỉ đúng current approved revision; resubmit không nhân report count. Đây là làm rõ contract, không phải lỗi query đã có.

## 5. Rủi ro và cách xử lý

| Rủi ro | Thiết kế hiện tại | Điều cần giữ/bổ sung |
|---|---|---|
| Cross-branch/object leak | Có JWT/RLS + own/department policy | Mọi list/count/detail/revision/preview/stats/inbox phải áp authorized dataset trước projection; nested JSON refs không được RLS tự kiểm hộ |
| ADMIN/SUPER_ADMIN bypass | Đã nhận diện trong design | Coarse permission bypass không bỏ no-self-review/selected branch; SUPER_ADMIN actor global dùng unscoped transaction với explicit resource predicates theo source, không giả branch runner đọc được actor global |
| Review/submit race | Có report lock + version + command keys | Đóng DR-02/DR-04; root/revision/audit/notification/event cùng manager; replay không duplicate side effect |
| FK RESTRICT tác động CRM delete | Đã được mô tả | Test safe 23503→409, disable/soft-delete parent theo domain; không CASCADE archive để chữa delete error |
| Frozen history bị sửa | Có snapshot/hash và application integrity subscriber | Chặn frozen columns/delete, review metadata một lần; kiểm TypeORM inherited scope metadata/NOT NULL; không gọi generic CrmService cho report |
| KPI sai nghĩa hoặc precision | Design đã tách recorded-vs-actual và dùng string | paid_at/enrolled_at chỉ date; manual fallback rõ; không fake0/unavailable hoặc JS Number money; không sum metric khác unit/semantic hash |
| N+1 và latency | Có SQL aggregate/pagination nhưng resolver còn mở | Batch theo DR-05; query budget/EXPLAIN; không thêm bừa GIN/index hoặc bảng fact |
| Historical handover access | Chưa khép kín | Đóng DR-06/DR-07, giữ projection-only và snapshot-specific policy |
| Sensitive operational logs | Chưa nằm trong feature integration scope | Đóng DR-03 ở cả success/error/unauthorized paths |
| Permission/config drift | Có 9 codes nhưng chưa deployed | Seed catalog riêng, Settings hiển thị nhóm feature, explicit grants; không tự cấp quyền theo tên phòng ban |
| DB/CSKH rollout chưa kiểm | Đã ghi UNKNOWN | Read-only metadata/account verification khi có target; không coi manual-only code pass là CSKH live readiness |

19 endpoint đề xuất dùng singular kebab-case, pagination và envelope hiện hữu; static routes trước :id, không có literal method/route trùng trong danh sách. Các command Submit/Approve/Request Revision qua action endpoint, không PATCH status tự do, là hướng phù hợp. Chưa có implementation để chứng minh transaction/ACL/query performance bằng runtime.

## 6. Những quyết định cần chốt trước khi code

| Quyết định | Khuyến nghị review | Gate |
|---|---|---|
| Fresh bootstrap/RLS ordering | Chọn migration boundary/deferred table strategy của DR-01, không chỉ ghi test phải pass | Trước migration/entity integration |
| Review replay contract | Auth/scope trước replay; current-state/version check chỉ cho command mới; persisted fingerprint rõ | Trước workflow/DTO implementation |
| Logging nội dung báo cáo | Feature log allowlist cho request/response/error/URL search | Trước mở endpoint nhận dữ liệu báo cáo |
| Shift identity/time/overlap/backfill | Chốt code/giờ ca/timezone,7 ngày là default đề xuất, overlap có được phép không | Trước template/report validation |
| Target/handover history | Pin target window và xác định quyền recipient theo đúng revision, kể cả chuyển department | Trước inbox/origin API |
| CSKH và department readiness | Kiểm account type theo Auth/Settings thực tế; không cấp ADMIN/gán giả Sale | Trước bật feature cho CSKH/các department chưa xác minh |
| Leader scope | V1 một department hiện tại + permission; nếu nhiều department phải sửa policy/model trước | Trước approval rollout |
| KPI business definitions | Xác nhận recorded metrics được dùng, target/unit/rubric; actual occurrence thiếu event giữ manual | Trước publish template dùng AUTO |
| Approved reopen / handover ack | V1 chưa có; nếu bắt buộc thì cập nhật design trước, không lén thêm workflow lúc code | Review phạm vi release |
| Retention/parent delete | Chấp nhận RESTRICT và quy trình vô hiệu hóa/xử lý dữ liệu lịch sử | Trước migration rollout |

### Patch plan cho tài liệu liên quan

1. **DATABASE_DESIGN:** cụ thể hóa fresh bootstrap và incremental upgrade; bổ sung review replay storage/fingerprint vào revision mới; pin target-window JSON schema. Giữ 3 bảng, không thêm business table cũ bắt buộc ALTER.
2. **BACKEND_DESIGN:** thống nhất replay ordering, create/template linearization và lock order; batch resolvers/query strategy; explicit privacy logging integration; recipient-history resolver và draft stats semantics.
3. **API_CONTRACT:** bỏ điều kiện pending/current trước exact replay; bổ sung handover history lookup query/projection, target-window output; phân biệt own draft counts và frozen KPI totals; template.version cấp khi tạo row, lockVersion đổi khi edit/publish.
4. **REQUIREMENTS:** chốt stable shift identity/overlap, lịch sử recipient membership và operational log privacy; giữ UNKNOWN với account CSKH/business KPI chưa xác nhận.
5. **GAP_ANALYSIS:** bổ sung migration metadata-order và global logging integration gaps; giữ phân biệt reuse data với reuse admin service. Không tự đổi UNKNOWN thành REUSE khi chưa xác minh.
6. **IMPLEMENTATION_PLAN:** thêm test fresh migration order DR-01, replay sau decided/resubmitted DR-02, log redaction DR-03, create-vs-retire DR-04, reference query budget DR-05, superseded lookup/target snapshot DR-06/07 và own draft stats DR-08.

Các đề xuất trên chưa được áp dụng vào 6 tài liệu gốc trong lượt review này, để không che mất mâu thuẫn đang được review. Bản này là checklist thay đổi cần đóng trước khi kết luận READY.

## 7. Kết luận: NEEDS_REVISION

- **3 bảng mới là cần thiết và đủ cho phạm vi v1 hiện mô tả.** Không phát hiện cần tạo thêm business table hoặc thay báo cáo bằng Workspace/Portal generic record.
- Architecture/module boundaries, reuse Auth/RBAC/branch transaction, JSONB sections và immutable revision là hướng hợp lý; giữ thiết kế đó.
- **Chưa READY triển khai toàn bộ feature** vì DR-01/DR-02 là dependency/contract gap cụ thể; logging, batch resolution, template race và handover/shift policies còn cần đặc tả trước khi biến thành code.
- **Không kết luận BLOCKED**: có đủ source evidence để sửa thiết kế và kiểm thử cô lập. Thiếu DB target giới hạn live verification; không phải lý do phải đoán schema hoặc ngừng review.
- Sau khi cập nhật tài liệu, đóng findings và chốt business gates, review lại để chuyển READY. Runtime/migration/deployment vẫn phải có verification riêng trong task implementation được cho phép.

## 8. Verification của lượt review

- Đọc đầy đủ 6 tài liệu feature; đối chiếu system docs và source/migrations nêu trên. Kiểm số proposed API 19, permissions 9 và tables 3; không gọi số liệu này là API/schema đã tồn tại.
- Không có DB connection/config target; không chạy SELECT trên DB, app startup, build/test hoặc migration. Source trace của DR-01 chưa phải kết quả replay thực tế.
- Chỉ tạo DESIGN_REVIEW.md; giữ nguyên6 tài liệu thiết kế, docs/system, source/config và các thay đổi Markdown có trước lượt này. Fingerprint và local links được kiểm tra sau khi ghi tài liệu.

Kết quả QA: 39 local/source links không hỏng và line reference trong phạm vi file; fingerprint 637 file hiện hữu không đổi. Chỉ có DESIGN_REVIEW.md mới. Không có trailing whitespace hoặc credential marker JWT/private-key/bcrypt trong tài liệu; git diff --check đạt cho tracked changes. Đây là QA tài liệu, không phải backend test hoặc migration replay.

## Cập nhật implementation Phase 1 — 04/11/2026

Không thay kết luận review lịch sử thành READY cho toàn feature. Đã có 3 entity, 1 foundation migration, module registration, incremental RLS và 9 permissions; không có report API. DR-01 được xử lý cho đúng 3 bảng feature ở bootstrap, không bỏ qua missing legacy. Fresh replay đã tái hiện một blocker cũ khác: classroom_participant_permission thiếu migration CREATE TABLE; test provision bảng đó từ entity trong fixture riêng, không phải một migration production bổ sung. DR-02 đã thêm reviewed_from_version/review_fingerprint và sửa thứ tự replay trong API contract; service replay chưa triển khai. DR-04 có template FOR SHARE ở DB guard; service lock ordering vẫn cần Phase 2. DR-03/05/06/07/08 còn là gate của phase tương ứng. BaseEntity đúng 5 cột audit; scope cũ được chuyển sang BranchScopedEntity theo xác nhận của user.

[Chi tiết bằng chứng và phần chưa hoàn thành](PHASE_1_IMPLEMENTATION.md).
