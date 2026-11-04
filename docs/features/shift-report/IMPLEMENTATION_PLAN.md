# Shift Report — Implementation Plan

Trạng thái cập nhật 04/11/2026: **Phase 1 source đã triển khai, có kiểm chứng trên fixture cô lập; fresh install nguyên trạng còn BLOCKED bởi migration debt legacy**. Chưa triển khai Phase 2 trở đi. Theo xác nhận của user, DTO/service/controller/Swagger nghiệp vụ không thuộc Phase 1. [Bàn giao, file manifest và verification](PHASE_1_IMPLEMENTATION.md). Các ghi nhận “chưa code/chưa test” ở phần lịch sử task thiết kế phía dưới chỉ áp dụng thời điểm tạo thiết kế, không phải trạng thái hiện tại.

## 1. Thứ tự và dependency

```mermaid
flowchart LR
  P0[0. Chốt policy và kiểm schema] --> P1[1. Schema / RLS / permissions]
  P1 --> P2[2. Templates và manual draft]
  P2 --> P3[3. Submit / revision / review]
  P3 --> P4[4. Hybrid KPI adapters]
  P3 --> P5[5. Statistics / handover inbox]
  P4 --> P6[6. Regression / rollout readiness]
  P5 --> P6
```

Các phase kiểm thử độc lập ở DB/test fixture cô lập; không phải đề xuất deploy API nửa workflow cho nhân viên sử dụng. Chỉ grant feature roles/bật consumer khi phase cần cho phạm vi release đã đạt acceptance. Các thay đổi Auth CSKH nếu cần là compatibility scope riêng, không giấu trong report CRUD.

## 2. Phase 0 — Review nghiệp vụ và read-only readiness

**Deliverable:** quyết định được ghi nhận về shiftCode/giờ ca/timezone, maxBackfillDays, rubric/KPI semantics, Leader scope, handover ack và approved reopen; read-only schema/data-quality checklist. Chưa viết migration để “thử rồi tính”.

1. Review [REQUIREMENTS](REQUIREMENTS.md) và [GAP_ANALYSIS](GAP_ANALYSIS.md). Chốt 3 bảng, JSONB sections và same-department review v1; nếu bắt buộc multi-department approval hoặc acknowledgement độc lập thì cập nhật design trước code.
2. Kiểm account CSKH/các bộ phận khác: staff.type hiện tại có được [AuthService](../../../src/modules/auth/auth.service.ts#L275)/[SettingsEmployeeDto](../../../src/modules/system-settings/system-settings.dto.ts) chấp nhận không. Không đổi thành Sale/Admin chỉ để truy cập report.
3. Khi có DB target được cung cấp/cấu hình hợp lệ: mở connection read-only, transaction READ ONLY, statement timeout; chỉ SELECT information_schema/pg_catalog và metadata cần thiết. Không boot AppModule vì [CrmSeedService](../../../src/crm/crm-seed.service.ts) có upsert.
4. Xác minh table/index/FK hiện hữu, migrations ledger, RLS policies/triggers/readiness và DB role không BYPASSRLS/superuser cho runtime. Kiểm departmentId null/cross-branch, staff-user linkage và canonical permission catalog bằng count/IDs tối thiểu; không export PII/credential.
5. Đối chiếu các provider KPI từ E08–E11: field thật, time precision, actor attribution và volume. Mark unsupported nếu không có dữ liệu, không tự backfill timestamp theo phỏng đoán.

**Gate:** rõ department/Leader identity; nhận diện DB role/metadata nếu được phép; những unknown chưa cần cho manual-only v1 được tắt rõ theo template. Nếu không có DB thì phát triển/test cô lập được, nhưng không gắn nhãn “schema production verified”.

## 3. Phase 1 — Foundation schema, tenant security và permission catalog

**Scope dự kiến:** 3 entity + registrations; migration mới DDL/constraints/indexes/immutability/RLS; permission definitions/seed; tests metadata/security. Không tạo generic resource/controller.

- Tạo schema theo [DATABASE_DESIGN](DATABASE_DESIGN.md): template, report, revision; NOT NULL scope, unique business key, report optimistic version, template lockVersion, immutable submission content.
- Thêm entity vào [CRM_ENTITIES](../../../src/modules/entities.ts), không CRM_RESOURCES/generator. Feature module import AppModule theo convention, chưa grant employee roles mặc định.
- Refactor/extract phần đăng ký incremental của [branch-security.ts](../../../src/database/branch-security.ts) trong scope rõ, không reset/backfill toàn bộ protected table registries cho live upgrade. Giữ 4 policy và 2 named branch triggers; snapshot immutability trigger không là policy thứ 5.
- Fresh DB path và upgrade DB path đều cài đủ RLS cho 3 bảng. Không sửa migration cũ để phụ thuộc state mới; source Initial migration dùng registry động cần kiểm regression replay riêng.
- Seed 9 permission codes mới có idempotency qua cùng pattern upsert; bổ sung nhóm feature cho Settings catalog, không sinh report CRUD. Không grant `super_admin` cho staff thường hoặc tạo role Leader bằng UserType.

**Kiểm thử độc lập:** metadata tên/type/nullability; migration up từ pre-feature fixture; fresh replay fixture; foreign-key/scope mismatch bị reject; unique staff/date/shift qua hai template; snapshot UPDATE/DELETE bị chặn; template published definition bất biến; readiness/coverage pass khi có đủ 3 tables và fail nếu thiếu registration; existing RLS regression không đổi.

**Gate:** migration atomic trên fixture, old/new app metadata coverage được giải thích; không mass UPDATE source CRM; không thêm parent cascade làm mất report history. Down chỉ được trên fixture trống hoặc có refusal rõ khi có history.

## 4. Phase 2 — Template và draft manual

**Scope:** controllers/service/DTO nền, template create-version/edit/publish/retire, options/target options, report create/list/detail/patch, feature policy.

- Resolve actor staff/branch/dept; validate nonstaff/no department, SUPER_ADMIN explicit branch và self-create boundary.
- Template validation: shift time/cross-midnight/nonoverlap, metric keys/unit/mode, rubric, bounds. Publish lock department + template rows, retire version trước và pin version mới.
- Draft structural validation; unique report business key; expectedVersion; optional rekey ngày/ca chỉ trước submit đầu. Không cho client set owner/status/period/auto values.
- Read projection/query scope ngay từ SQL; owner thấy draft, người khác không thấy private draft. List/target options có pagination, không mở Workspace snapshot admin cho staff.

**Kiểm thử độc lập:** ca qua nửa đêm và giao ca đúng boundary; hai create concurrent chỉ một report; stale edit bị409; template concurrent edit/publish chỉ một lệnh thành công; retired template không nhận report mới; old pinned template giữ được; staff branch/dept/role đổi thì visibility được kiểm lại; mọi branch/filter/scope spoof bị reject.

**Gate:** có thể tạo và cập nhật draft manual trong test HTTP pipeline thực với guards/interceptors; không coi pass service mock là đủ auth proof. Không thêm route live cho staff trước khi submit/review release scope hoàn thiện.

## 5. Phase 3 — Workflow, immutable submissions và review

**Scope:** submit/resubmit/revisions/review; complete validation; audit + notification + resource publisher transactional. Manual metrics đủ để test end-to-end, AUTO chưa bật ở template nếu phase4 chưa xong.

- Frozen snapshot gồm context/template/manual KPI/tasks/follow-ups/handovers/next plan/self assessment, hash consistency và schema version.
- State machine và row lock/optimistic checks; submitRequestId/reviewRequestId persisted trên revision, replay không duplicate side effects.
- Reviewer cùng department + permissions; admin trong branch; no self-review theo cả user/staff; approved terminal. Review không tính lại CRM.
- Revision read check parent permission; reviewer không thấy live draft sau changes_requested.
- Audit event metadata/hashes, notification insert manager và `pg_notify` explicit report scope trong cùng transaction; không gọi admin Workspace.notify hoặc whitelist interceptor sai selected branch.
- Không có reviewer configured: submit vẫn lưu, warning rõ và branch admin queue truy cập được; không báo đã gửi cho một Leader không có account.

**Kiểm thử độc lập:** draft→submitted→changes_requested→edit→resubmit→approved; denied self-review kể cả ADMIN/SUPER_ADMIN; reviewer khác department/branch denied; root version/revision count đúng; hai reviewer cạnh tranh chỉ một decision; replay sau status thay đổi vẫn đúng original command; key mismatch409; simulated lỗi revision/audit/notification/NOTIFY rollback toàn mutation.

**History tests:** đổi tên staff/department, sửa template, thay/delete source CRM không đổi revision payload/hash đã gửi; draft sửa không sửa submitted revision. FK RESTRICT parent delete có lỗi an toàn, không cascade mất lịch sử. Submitted snapshot read không phụ thuộc source record còn tồn tại.

**SUPER_ADMIN tests:** token home branch A nhưng chọn report branch B; explicit branch predicates và event branch B đúng; actor user global scope null vẫn ghi review FK được trong transaction source-compatible. Không vô tình query global actor trong branch RLS rồi fail hoặc leak branch A.

**Gate:** các invariant snapshot/security/atomicity đạt trên PostgreSQL-compatible integration fixture; test HTTP dùng global ValidationPipe/envelope và RLS. App/DB thật vẫn cần verification riêng khi được phép.

## 6. Phase 4 — Automatic/Hybrid KPI adapters

**Scope:** 5 candidate metric adapters trong GAP_ANALYSIS, capability registry, preview và submit observation; không triển khai call/conversion/cash event model mới trong report feature.

- Mỗi metric có definition/version/actor/time/status semantics rõ; ownerUserId khác ownerStaffId; window half-open và scope branch.
- Query nhiều observation qua một parameterized SQL statement/CTEs, không giả nested REPEATABLE READ nâng isolation root của [BranchTransactionService](../../../src/common/branch-scope/branch-transaction.service.ts).
- Manual/AUTO/HYBRID/fallback/override theo template; raw observation không bị thay bằng effective manual; available0 khác unavailable/null.
- Money/decimal dùng string + PostgreSQL numeric/fixed-scale arithmetic; aggregate values vượt JS safe integer vẫn chính xác.
- Backdate observation ghi current-row semantics; không suy current assignedSale/status thành event lịch sử. Failed SQL query rollback command, không catch rồi tiếp tục transaction aborted.

**Kiểm thử độc lập:** exact start boundary tính, exact end không tính; overnight date; createdBy attribution khác Sale/collector không bị trộn; payment pending/cancelled không counted successful; current status đổi trước submit được ghi semantics; valid empty result0; unavailable không0; required auto failure không tạo revision; manual override có/thiếu lý do; snapshot không thay sau nguồn đổi; resubmit mới khác revision cũ; preview nonbinding; injection vào metric/field/order key bị reject.

**Gate:** business owner xác nhận tên KPI/ý nghĩa, đặc biệt recorded payments không được rename thành actual cash per shift. Metric chưa có event đủ giữ manual/disabled; không chờ đủ mọi integration để manual feature hoạt động.

## 7. Phase 5 — Reporting, statistics và handover inbox

**Scope:** report/revision read projections hoàn chỉnh, thống kê và inbox; không task acknowledgement.

- Dataset authorized trước count/groupBy. Stats default approved/current revision duy nhất; filter status pending/changes_requested explicit; draft chỉ own. Group historical dimensions từ report snapshot/header.
- KPI totals group semantic hash/unit; count/money cộng, percent không sum; unavailable sample tách zero; target0 achievement null. Không tính compliance/absence khi thiếu roster.
- Inbox chỉ current recipient staff hoặc department; projection không có full report KPI/customer/self-assessment; old origin item chỉ mở phần đã nhận, không cấp parent access.
- Pagination/range/group cap đúng contract. Đọc JSONB bằng SQL, không gọi Workspace.snapshot rồi lọc array trong memory. Đo query plan/cardinality trong fixture representative trước khi thêm GIN hoặc fact table.

**Kiểm thử độc lập:** không double-count resubmission; staff chuyển department không viết lại lịch sử report; một metric khác unit/hash không gộp; recipient không GET full revision của người khác; target staff/department cross-branch denied; inbox theo latest revision và trạng thái review; reporter sửa draft chưa submit không làm inbox đổi; superseded origin vẫn được nhận diện đúng.

**Gate:** bounded payload/query và all-scope authorization tests; aggregate totals đối chiếu snapshot fixtures chính xác. Chưa tách metric/handover tables nếu chưa có bottleneck hoặc independent workflow.

## 8. Phase 6 — Regression và rollout readiness, không tự deploy

1. Chạy focused unit/integration/HTTP/RLS suites cho feature; regression AuthGuard/PermissionGuard/branch transactions/Settings/Workspace/realtime khi có đổi shared registration. Mỗi test suite phải review setup và target để không ghi DB thật.
2. Chạy build và `git diff --check`; tránh dùng `npm run lint`/format ghi source ngoài scope nếu không chủ đích. Existing scripts verify/demo/cleanup không mặc định read-only.
3. Kiểm fresh migration replay + upgrade path với baseline fixtures và immutable-history protections. Không dựa chỉ pg-mem cho policy/trigger semantics; dùng PostgreSQL hoặc PGlite phù hợp và xác nhận tính tương thích các tính năng đã dùng. [Test infrastructure](../../system/VERIFICATION.md).
4. Cập nhật System Documentation sau khi feature thực sự tồn tại: module/entity/API/DTO/schema/business/auth/reuse/integrations counts và debt, không cập nhật count implementation chỉ vì design được viết.
5. Chuẩn bị exact permission grants/department mapping, template business config, migration readiness, rollback app tương thích giữ schema. Không chạy deploy.sh vì nó gồm pull/install/build/migration/PM2 reload. [Deployment source](../../../deploy.sh).
6. Sau khi có authorization triển khai riêng: migrations trước new workers, readiness check; test bằng employee/Leader/ADMIN/SUPER_ADMIN trong scope thực, reboot/reconnect/duplicate commands và lịch qua nửa đêm. Chỉ kết luận live sau khi có bằng chứng thực tế.

**Gate cuối:** user review design và implementation diff, test evidence cùng residual unknowns. Task thiết kế hiện tại dừng trước phase1.

## 9. Traceability requirement → phase

| Requirement | Phase chính | Verification |
|---|---|---|
| SR-01/SR-02 ngày ca/draft | 1–2 | unique business key, period derivation, owner + optimistic version |
| SR-03/SR-14 submit/history | 1/3 | immutable revision, replay/concurrency, full transaction rollback |
| SR-04 task/result | 2–3 | nested schema + submit completeness |
| SR-05/SR-06 KPI hybrid | 2/4/5 | metric semantics, typed values, unavailable vs zero, snapshot totals |
| SR-07 follow-up | 2–3 | source permission/branch, subject union, frozen minimal labels |
| SR-08 bàn giao | 3/5 | transactional save + scoped inbox, no implicit parent access |
| SR-09 kế hoạch ca sau | 2–3/5 | date/shift/window/origin validation |
| SR-10 đánh giá | 2–3 | rubric/self/reviewer separation |
| SR-11 Leader review | 0/1/3 | permission+department, no self, current revision decision once |
| SR-12 thống kê | 5 | filtered authorized snapshot dataset, latest revision, semantic groups |
| SR-13 nhiều template | 1–2 | version/lockVersion, immutable publication, pinned historical read |

## 10. Verification của task thiết kế này

- Đã đối chiếu các tài liệu system/root yêu cầu và source/migrations liên quan, kết luận theo evidence catalog; `docs/system/ERD_Di_Ichi_CRM.md` vắng, root ERD tồn tại.
- Không có DB target cấu hình hoặc `.env`, không thực hiện truy vấn DB ở lượt này; không có bằng chứng live schema/data/RLS/account CSKH.
- Chỉ tạo REQUIREMENTS.md, GAP_ANALYSIS.md, DATABASE_DESIGN.md, BACKEND_DESIGN.md, API_CONTRACT.md và IMPLEMENTATION_PLAN.md. Các thay đổi Markdown system/root có trước task được giữ nguyên.
- Kiểm link/cross-reference, số route/permission/table được thực hiện sau khi hoàn tất nội dung; không gọi những kiểm tra tĩnh đó là backend tests/build pass.

## 11. Checklist review còn mở

Chốt giờ/định danh ca và grace period; account type/department CSKH; KPI chính thức và attribution; Leader cùng department hay cần delegation; người nhận bàn giao có cần acknowledgement; report approved có cần reopen; DB role/RLS/department data và retention/hard-delete policy; route FE notification target sau này. Không tự triển khai assumption thành production behavior trước khi review.

## 12. Kết quả QA tài liệu

- Đủ 6 file được yêu cầu, 3 bảng khuyến nghị, 19 cặp method/route duy nhất và 9 permission codes nhất quán giữa schema/backend/API/plan.
- Kiểm 117 local file/source links: không có link hỏng hoặc line reference vượt file; anchor evidence tồn tại. 8 JSON examples parse hợp lệ.
- So sánh fingerprint 631 file source/config/tài liệu hiện hữu với đầu task: không thay đổi; không có file mới ngoài docs/features/shift-report. Các thay đổi root/system từ task trước được giữ nguyên.
- Không có trailing whitespace trong 6 file mới; git diff --check đạt cho tracked changes. Quét marker JWT/private key/bcrypt hash không thấy dữ liệu dạng credential trong tài liệu mới.
- Đây là QA thiết kế/Markdown, không phải test Backend, DB migration, runtime authorization hoặc xác minh deployment. Dừng tại thiết kế để user review.
