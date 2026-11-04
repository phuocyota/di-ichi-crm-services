# Shift Report — Database Design

Trạng thái: **đề xuất schema, chưa tạo entity/migration hoặc ghi DB**. Ngày: 04/11/2026. Nguồn schema hiện tại: [Database inventory](../../system/DATABASE_SCHEMA.md), [root ERD](../../../ERD_Di_Ichi_CRM.md), [evidence E01–E18](GAP_ANALYSIS.md#evidence).

## 1. Các phương án

| Phương án | Bảng mới | Trade-off |
|---|---|---|
| Dùng Workspace kinds | 0 | Vẫn phải làm mới ownership/state machine, unique expression indexes và bảo vệ JSON history; trộn endpoint admin với report nhân viên. Không khuyến nghị vì E02/E03/E12 |
| Tối thiểu có boundary riêng | 2: shift_report_template, shift_report | Submission history nằm JSONB append trong report. Có thể đáp ứng low volume nhưng row lớn dần, rewrite JSON, khó giữ immutable từng revision và query lịch sử; không dùng audit_log thay revision archive |
| **Khuyến nghị v1** | **3: shift_report_template, shift_report, shift_report_revision** | Header scalar để filter/ACL; section JSONB; mỗi lần gửi một revision nhỏ độc lập, không cần bảng task/KPI/approval riêng |
| Mở rộng theo nhu cầu đo được | Giữ 3 bảng nền; chỉ tách metric fact / handover work item / reviewer delegation nếu có yêu cầu độc lập | Metric fact khi aggregate JSONB là bottleneck đã profiling; work item khi có ack/assign/complete xuyên nhiều ca; delegation khi một Leader quản nhiều department. Không tạo trước trong v1 |

Không thêm shift master table: ca v1 là cấu hình trong template definition có version và snapshot. Nếu cần roster/holiday/overtime/attendance reconciliation, đó là capability scheduling riêng cần thiết kế sau; không dùng schedule lớp học như ca nhân viên.

## 2. ERD đề xuất

```mermaid
erDiagram
  branch ||--o{ shift_report_template : scopes
  department ||--o{ shift_report_template : defines
  branch ||--o{ shift_report : scopes
  staff ||--o{ shift_report : subject
  user ||--o{ shift_report : author
  department ||--o{ shift_report : department_at_creation
  shift_report_template ||--o{ shift_report : pins_version
  shift_report ||--o{ shift_report_revision : submissions
  user ||--o{ shift_report_revision : submits_or_reviews
```

AuditLog/Notification dùng bảng hiện có, không phải bảng archive con. Customer/student/guardian/task refs trong JSONB là logical reference, **không giả là SQL FK**. Các reference cần validate ở service. Sơ đồ trên là thiết kế mới, không phải database introspection.

## 3. Shared conventions

Theo xác nhận implementation: [BaseEntity](../../../src/common/sql/base.entity.ts) chỉ có 5 cột id, created_at, updated_at, created_by, updated_by. [BranchScopedEntity](../../../src/common/sql/branch-scoped.entity.ts) kế thừa BaseEntity và giữ nullable scope_branch_id cho 58 entity cũ; không đổi type/nullability/schema của chúng. Ba entity mới dùng [ShiftReportBaseEntity](../../../src/modules/shift-report/shift-report-base.entity.ts) riêng với scope NOT NULL và audit timestamptz. TypeORM hiện tại không override metadata column kế thừa theo cách cần thiết; không sửa timestamp/nullability audit của toàn bộ CRM để phục vụ feature. Tên bảng/column snake_case, property camelCase.

- PK: UUID generated, cùng convention dự án.
- Audit time/period/submission/review: timestamptz; work_date: date.
- State: varchar + CHECK allowlist, tránh thêm PostgreSQL enum chỉ để vài state workflow.
- JSONB object đều có `schemaVersion: 1`, CHECK jsonb_typeof = object và giới hạn byte size; nested shape kiểm tại DTO/domain validator.
- Money/KPI decimal trong JSON là canonical decimal string; không dùng JS Number cho bigint money.
- Không soft-delete revision/report, không có public DELETE. Submitted/approved snapshot có application integrity subscriber riêng. Template published definition không sửa trực tiếp.
- New tables chỉ vào CRM_ENTITIES và feature TypeOrmModule registration; **không đưa vào CRM_RESOURCES/CRM_MODULES để sinh generic CRUD bypass workflow**. E07/E15.

## 4. shift_report_template

**Vì sao tạo:** hiện chưa có template theo department/version/schema. WorkspaceRecord chỉ có kind/name/status/content và admin CRUD; không có publication immutability, version unique hoặc report schema validation. E01/E02/E16.

**Tái sử dụng:** FK branch/department; version row chứa definition JSONB, không tạo field/KPI/section/shift template children.

| Column mới ngoài BaseEntity | Type / nullability | Ý nghĩa |
|---|---|---|
| department_id | uuid NOT NULL | FK department, RESTRICT |
| code | varchar(64) NOT NULL | Mã template family ổn định, ví dụ SALES_END_SHIFT |
| version | integer NOT NULL, >=1 | Version definition, khác report optimistic version |
| lock_version | integer NOT NULL DEFAULT 1 | Optimistic counter cho draft edit/publish/retire; không tăng definition version khi autosave |
| name | varchar(200) NOT NULL | Nhãn snapshot khi publish |
| status | varchar(24) NOT NULL | draft / published / retired |
| definition | jsonb NOT NULL | schemaVersion, timezone, shiftDefinitions, sections, kpiDefinitions, rubric, submissionRules |
| published_at | timestamptz nullable | Có giá trị khi từng publish |
| definition_hash | varchar(64) nullable | SHA-256 canonical schema/definition/name khi publish; hash là consistency checksum, không phải chữ ký số |

Constraints/index đề xuất:

- `uq_shift_report_template_version(scope_branch_id, department_id, code, version)`.
- Partial unique `uq_shift_report_template_published(scope_branch_id, department_id, code) WHERE status='published'`.
- `idx_shift_report_template_scope(scope_branch_id, department_id, status, code)`.
- Scope FK → branch RESTRICT; department FK RESTRICT. Không dùng composite FK vì installer hiện tại reject composite FK (E06). BranchWriteGuard/reference_rule + service kiểm department cùng branch.
- CHECK version >=1, lock_version>=1; code regex `^[A-Z][A-Z0-9_]{0,63}$`; status allowlist; definition object ≤64 KiB.
- Publish yêu cầu definition_hash/published_at; sau publish không sửa code/version/department/name/definition/hash. Chỉ cho chuyển published→retired và tăng lock_version/updated audit fields; không “retired→draft”. Published/retired row không bị xóa. Draft template có thể PATCH, không có API delete v1.
- Publish cùng family: lock department row rồi các template rows theo thứ tự ID; atomically retire published cũ và publish draft mới. Row version allocation dựa unique constraint + retry/409, không dựa COUNT không khóa.

Một template row là một version, không thêm template_version table. Report pin template_id; template definition được copy vào revision để lịch sử không phụ thuộc join sống.

## 5. shift_report

**Vì sao tạo:** cần subject/date/shift uniqueness, state machine, department scope và optimistic concurrency. Workspace/Care/Attendance không đáp ứng các invariant đó. E02/E04/E05.

**JSONB/FK:** scalar header cho join/filter; draft nội dung nằm JSONB. Subject là staff, author là user; không tạo employee/customer/department replica.

| Column mới ngoài BaseEntity | Type / nullability | Ý nghĩa |
|---|---|---|
| owner_staff_id | uuid NOT NULL | FK staff RESTRICT; employee identity dùng thống kê/unique |
| owner_user_id | uuid NOT NULL | FK user RESTRICT; account được quyền soạn/gửi |
| department_id | uuid NOT NULL | Department lúc tạo, FK RESTRICT; không join staff hiện tại để phân loại lịch sử |
| template_id | uuid NOT NULL | FK shift_report_template RESTRICT, pin version |
| work_date | date NOT NULL | Ngày bắt đầu ca theo timezone snapshot |
| shift_code | varchar(32) NOT NULL | Stable shift key từ template, không phải label |
| timezone | varchar(64) NOT NULL | V1 Asia/Ho_Chi_Minh, không do client tùy chọn |
| period_start_at | timestamptz NOT NULL | Server derive từ date/shift/timezone |
| period_end_at | timestamptz NOT NULL | EndDayOffset xử lý qua nửa đêm |
| status | varchar(24) NOT NULL DEFAULT draft | draft / submitted / changes_requested / approved |
| version | integer NOT NULL DEFAULT 1 | Optimistic counter; mọi mutation thành công tăng 1 |
| submission_no | integer NOT NULL DEFAULT 0 | Revision mới nhất; không dùng optimistic version làm revision number |
| last_submitted_at | timestamptz nullable | Cache header cho list/filter, cập nhật cùng transaction revision |
| context_snapshot | jsonb NOT NULL | schemaVersion, staff ID/code/name, user ID, department/branch ID/name, shift label; pin lúc tạo/rekey ca trước lần gửi đầu |
| draft_payload | jsonb NOT NULL | Tasks, kpiInputs/overrides, followUps, handovers, nextShiftPlan, selfAssessment và notes |

Constraints/index đề xuất:

- `uq_shift_report_staff_date_shift(scope_branch_id, owner_staff_id, work_date, shift_code)`. Không đưa template_id vào unique; đổi template không tạo report thứ hai cho cùng ca.
- `idx_shift_report_owner_date(scope_branch_id, owner_staff_id, work_date DESC, id)`.
- `idx_shift_report_department_date(scope_branch_id, department_id, work_date DESC, id)`.
- `idx_shift_report_review_queue(scope_branch_id, department_id, work_date, id) WHERE status='submitted'`.
- Scope index `(scope_branch_id)` theo RLS convention; không mặc định tạo thêm index từng JSON field.
- CHECK period_end_at > period_start_at và duration >0, ≤24h; version>=1, submission_no>=0; state allowlist; status=draft iff submission_no=0; draft payload object ≤64 KiB; context object size bounded 16 KiB.
- Scope FK branch và owner/template/department FKs đều RESTRICT. Service kiểm scope parent, subject-user linkage và template.departmentId=report.departmentId. Không khai báo OneToOne với user/staff; đây là ManyToOne.
- Header owner/branch/department/template không đổi. work_date/shift/period/context.shift chỉ được rekey trước submission_no>0 và phải kiểm unique lại; sau submit tất cả dimension đóng băng.
- Không lưu current_revision_id tạo circular FK. Lấy current revision bằng `(report_id, revision_no=submission_no)` qua unique index. Root status và revision outcome đồng bộ trong service transaction; không có generic mutation route.

Không có owner assignment history trước ngày feature ra đời; report backdate dùng context lúc tạo, không suy ra department cũ từ data không tồn tại. Nếu cần báo cáo cho bộ phận trước khi chuyển, phải chốt nghiệp vụ và thêm explicit authorized correction flow sau.

## 6. shift_report_revision

**Vì sao tạo:** cần giữ từng bản submit/resubmit độc lập, không bị draft update hoặc audit retention thay đổi. AuditLog vẫn có CRUD và actor cascade nên không đủ archive (E12). JSONB history trong một row là phương án tối thiểu nhưng không khuyến nghị.

**Tối thiểu hóa:** một row mỗi lần gửi; chứa snapshot đầy đủ và **một quyết định duyệt**. Không tạo approval/approval_step/approval_history riêng cho workflow một cấp.

| Column mới ngoài BaseEntity | Type / nullability | Ý nghĩa |
|---|---|---|
| report_id | uuid NOT NULL | FK shift_report RESTRICT |
| revision_no | integer NOT NULL, >=1 | Sequence 1..n theo parent lock |
| submitted_from_version | integer NOT NULL | expectedVersion của submit đầu tiên, phục vụ replay match |
| submit_request_id | uuid NOT NULL | Idempotency key, scoped theo report |
| submitted_by_user_id | uuid NOT NULL | FK user RESTRICT, phải owner |
| submitted_at | timestamptz NOT NULL | Thời điểm gửi do server đặt |
| snapshot | jsonb NOT NULL | Frozen content/context/template/KPI/provenance schemaVersion=1 |
| snapshot_hash | varchar(64) NOT NULL | SHA-256 canonical snapshot; không thay thế tamper-proof signing |
| review_status | varchar(24) NOT NULL DEFAULT pending | pending / approved / changes_requested |
| review_request_id | uuid nullable | Key lệnh review thành công, scoped report |
| reviewer_user_id | uuid nullable | FK user RESTRICT |
| reviewed_at | timestamptz nullable | Server clock |
| review_comment | text nullable | Required trim/nonempty khi changes_requested |
| review_assessment | jsonb nullable | Rubric score/comment đã validate; không sửa selfAssessment |
| reviewer_snapshot | jsonb nullable | Name/staffId/departmentId và scope dùng lúc quyết định |
| reviewed_from_version | integer nullable, >=1 khi decided | expectedVersion gốc của review, theo DR-02 |
| review_fingerprint | varchar(64) nullable, hex SHA-256 khi decided | Canonical command fingerprint cho replay theo DR-02 |

Constraints/index đề xuất:

- `uq_shift_report_revision_number(report_id, revision_no)`.
- `uq_shift_report_submit_request(report_id, submit_request_id)`.
- Partial unique `(report_id, review_request_id) WHERE review_request_id IS NOT NULL`.
- `(scope_branch_id, report_id, revision_no DESC)` cho scoped history pagination.
- CHECK snapshot object và ≤256 KiB; review_status allowlist; pending thì reviewer/reviewed_at/review_request_id null; decided thì cả ba nonnull; changes_requested có comment nonblank; reviewed_at>=submitted_at.
- `scope_branch_id` bằng parent report. Reference rule report_id→shift_report + service check. Single-column FK, không composite FK. reviewer có thể là global SUPER_ADMIN account; special actor xử lý theo BACKEND_DESIGN, không giả user scope luôn bằng report scope.
- Application integrity subscriber: cấm UPDATE frozen columns, id/scope/creation fields/submission key/snapshot/hash. Chỉ cho một lần đổi pending→approved/changes_requested cùng review fields và updated_by/updated_at; sau quyết định cấm đổi review. Cấm DELETE revision. Không tạo trigger nghiệp vụ; giữ đúng bốn RLS policies.
- Draft changes và history read không UPDATE revision; resubmit luôn INSERT row mới.

## 7. JSONB schema và source/snapshot boundary

| JSON block | Dữ liệu gốc / mutable | Snapshot khi submit |
|---|---|---|
| context | FK staff/user/department/branch | ID + nhãn tối thiểu pin lúc tạo, shift/period server derive; không tự đổi theo name mới |
| template | Template row pin | Version/code/name/definition/hash copy, để render không phụ thuộc config hiện tại |
| tasks | User nhập | Stable item IDs, result/status/reason, không link tới task engine chưa có |
| kpis | Manual input + computed observations | Definition key/version/unit/target/raw auto/manual/effective/reason/observedAt/query semantics/source count; numeric strings |
| followUps | Student/guardian ref hoặc manual subject | Minimal ID/code/name + reason/nextAction/dueAt; không copy profile/phone/email cả dataset |
| handovers | Target staff hoặc department + item data | Nội dung/target identifiers/label, date/shift, source task ref; inbox read projection |
| nextShiftPlan | Planned items và target date/shift | Planning snapshot, không tự ghi source care/appointment |
| selfAssessment | Rubric answers/score/note | Bản tự đánh giá lúc submit; review riêng ở revision columns |

Nested customer/recipient IDs trong array JSONB **không được installer RLS validate tự động**. `jsonRefs` của [branch-security.ts](../../../src/database/branch-security.ts) chỉ bao các key/path đã code; feature phải validate typed nested refs bằng resolver và query scoped. Chỉ chấp nhận source kind allowlist, không cho client gửi table/SQL/path tùy ý.

Không lưu toàn bộ source rows cho automatic KPI: lưu aggregate/provenance/query definition, source count và optional sample ID tối đa 20; sample không phải danh sách đầy đủ hoặc chứng cứ mọi row. Nếu cần source-level immutable evidence sau này, cần thiết kế archival riêng; không hứa có historical drilldown từ live FK.

## 8. Snapshot consistency và transaction

Submit transaction: lock actor staff → report → xác minh version/state/template/ref → một SQL statement aggregate các source KPI cần thiết → build/freeze snapshot → INSERT revision → update report counter/state → audit + notification + pg_notify → commit. Template definition đã immutable nên không race chỉnh definition giữa các bước.

Nguồn `BranchTransactionService` đã mở root transaction READ COMMITTED và chạy readiness queries trước handler (E05). **Không đề xuất `manager.transaction('REPEATABLE READ')` lồng bên trong như thể nó nâng được isolation root.** V1 gom automatic observations vào một parameterized statement/CTEs để dùng cùng statement MVCC snapshot; manual/header validation diễn ra trong transaction nhưng không hứa toàn bộ CRM là point-in-time snapshot đồng nhất giữa mọi query. observedAt do SQL statement clock trả, không lấy từ client.

Snapshot lịch sử bất biến sau commit; nguồn CRM thay đổi trước các lần resubmit vẫn có thể tạo observation mới ở revision sau. Không refresh automatic KPI của revision đã gửi hoặc lúc Leader approve.

## 9. Approval, audit và notification

Review transaction lock report/revision hiện hành; check submitted/current revision/expectedVersion và reviewer policy; một lần update review metadata + root state. AuditLog ghi transition IDs/state/hash và lý do, không copy cả report/PII vào before/after logs. NotificationEntity lưu thông điệp tối thiểu + target_path; gửi bằng manager repository trong cùng transaction, không gọi admin-only Workspace.notify.

`audit_log`, `notification`, `role`, `permission`, `user_role`, `role_permission` **không tạo lại**. AuditLog giúp tra action nhưng archive authoritative là revision; notification có thể bị đọc/xóa theo lifecycle hiện tại mà report vẫn render được.

## 10. RLS và migration strategy đề xuất

Không có migration file được tạo trong task này. Khi triển khai:

1. Tạo 3 bảng, constraints/index/FK và đăng ký application integrity subscriber theo dependency template→report→revision; không dùng synchronize.
2. Đăng ký 3 table vào branch_security.protected_table và reference_rule cho FK mới; apply đúng 4 RLS policies; không tạo trigger, scope NOT NULL/index theo model hiện tại.
3. Installer hiện có xóa/rebuild registries, propagate ownership và normalize data cũ. **Không gọi lại toàn bộ installer mù quáng trên production.** Cần extract/add helper incremental cho 3 bảng, đồng thời kiểm fresh install path; không rerun mass UPDATE dữ liệu cũ chỉ để thêm feature. E06.
4. `branch_security.ready()` yêu cầu entity metadata coverage. Migration/schema/RLS phải hoàn tất trước khi boot binary đăng ký thêm entity; nếu thiếu, tất cả non-super scoped requests có thể fail closed, không chỉ feature.
5. Seed các permission feature từ danh mục riêng; không thêm resource để generator vô tình tạo DELETE/PATCH revision. Không cấp quyền staff/Leader theo tên department; quyền được admin phân bổ rõ qua RBAC.
6. Không sửa migration lịch sử để retroactively thêm table. Down cần kiểm không có report/revision dữ liệu và chỉ xóa registration của table feature; khi có lịch sử thì refuse destructive down, rollback app theo kế hoạch giữ DB.

SUPER_ADMIN hiện không vào BranchScopeInterceptor. Giữ semantics đó: feature yêu cầu explicit branch predicate và parent/reference branch checks trong transaction unscoped; actor user của super-admin có thể global và không đọc được dưới branch RLS. Không bật branch transaction cho super-admin rồi giả reviewer FK global sẽ luôn pass. Non-super vẫn dùng branch RLS chung. Chi tiết API/policy ở BACKEND_DESIGN.

## 11. Ảnh hưởng dữ liệu cũ và vận hành

- Không backfill report từ Workspace/Payment/Attendance; không sửa table/row CRM để tạo report lịch sử.
- FK RESTRICT bảo vệ report history nhưng **thay đổi kết quả hard-delete** parent đã có report: generic staff/user/department/branch DELETE có thể bị 23503. Rollout cần kiểm controller error mapping và ưu tiên disable/soft-delete parent; không âm thầm chuyển FK thành CASCADE để “xóa được”. [CrmService.remove/execute](../../../src/crm/crm.service.ts).
- Deletion/anonymization phục vụ data retention là workflow riêng cần business/security review; v1 không hứa FK RESTRICT tương đương policy retention hoàn chỉnh.
- Không thêm GIN/metric fact index đại trà. Dùng EXPLAIN/cardinality khi implementation trên DB cô lập; nếu inbox JSONB/metric stats chậm thì cân nhắc expression index hoặc projection có owner/scope, không tải toàn dataset về Node.
- Trước migration phải read-only kiểm department null/cross-branch, permission role hiện hành, functions/policies/DB role và ledger. DB thực chưa được kiểm chứng trong task thiết kế.

## 12. Bảng không tạo trong v1

Không tạo employee, department, branch, customer, student, guardian, user/role/permission, audit, notification hoặc CRM care/payment tables. Không tạo report_task/report_kpi/report_follow_up/report_handover/report_next_plan/report_assessment/report_approval tables: các phần này là bounded section JSONB hoặc quyết định duy nhất trên revision. Không tạo reviewer_scope hoặc shift_master trước khi có multi-department delegation/roster requirement đã xác nhận.

## Implementation delta — Phase 1, 04/11/2026

[Migration foundation](../../../src/database/migrations/1793836800000-AddShiftReportFoundation.ts) chỉ CREATE 3 bảng; không ALTER business table cũ. Giới hạn JSONB theo octet_length(text): definition/draft 64 KiB, context 16 KiB, snapshot 256 KiB, review blocks 16 KiB; schemaVersion phải là JSON number 1. CHECK/FK/UQ/index do migration quản lý; business guards do application subscriber quản lý; synchronize=false vẫn bắt buộc. Hash được kiểm format, chưa tính/đối chiếu nội dung ở Phase 1 (service Phase 2/3).

Subscriber trước outer transaction commit yêu cầu revision và header commit cùng nhau, kể cả resubmission còn header ở changes_requested. Thứ tự: lock header → INSERT revision hoặc UPDATE review decision → UPDATE header → commit. Cả hai dùng chung submitted_at; không lấy hai thời điểm clock độc lập. Parent guard kiểm published template với FOR SHARE khi tạo report. Chưa có object-level service policy, payload completeness, audit/notification hay endpoint.

DR-01: bootstrap chỉ defer đủ 3 bảng feature khi cả 3 chưa tồn tại, chưa có migration ledger/registry của feature. Missing legacy/partial/applied-missing schema phải fail. Upgrade dùng đăng ký incremental, không reset registry/backfill cũ. Down từ chối nếu bất kỳ bảng feature có dữ liệu; giữ permission/grants đã cấu hình, không tự thu hồi quyền. Xem [implementation và giới hạn fresh replay](PHASE_1_IMPLEMENTATION.md).

Quyết định hiện tại: migration `ReplaceApplicationTriggers1793923200000` gỡ toàn bộ
trigger nghiệp vụ và trigger function cũ; giữ trigger nội bộ phục vụ FK. Chỉ đường
write qua TypeORM đã đăng ký subscriber thực thi invariant ứng dụng. Các ghi SQL
trực tiếp không còn được kiểm tra business invariant; RLS/constraints vẫn hoạt động.
