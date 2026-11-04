# Technical Debt và code quality

Ngày phân tích: 04/11/2026. Phạm vi: checkout hiện tại, không phải chứng nhận production. [Nguồn composition root](../../src/app.module.ts).

Không refactor/sửa lỗi trong lần phân tích. HIGH/MEDIUM/LOW phản ánh mức ưu tiên nếu deployment dùng đúng đường code đã chỉ ra. Mỗi phát hiện phân biệt bằng chứng source, suy luận rủi ro và xác minh runtime. Không dùng scan TODO hoặc tên file để kết luận feature incomplete.

## Ưu tiên

| ID | Mức | Vấn đề |
|---|---|---|
| TD-01 | HIGH | [Import row không atomic dù báo created/skipped theo row](#td-01) |
| TD-02 | HIGH | [Mật khẩu khởi tạo cố định dùng chung trong provisioning](#td-02) |
| TD-03 | HIGH | [Zoom token signer chưa kiểm quyền session/host theo nghiệp vụ](#td-03) |
| TD-04 | HIGH | [Thiếu app-level brute-force protection cho public login](#td-04) |
| TD-05 | MEDIUM | [Aggregate tài chính có khả năng stale khi concurrent mutation](#td-05) |
| TD-06 | MEDIUM | [Nhiều snapshot đọc nguyên collection và tính trong memory](#td-06) |
| TD-07 | MEDIUM | [Duplicate attendance workflow có khác timestamp semantics](#td-07) |
| TD-08 | MEDIUM | [Enrollment expiry/status chưa được enforce thống nhất tại cổng học tập](#td-08) |
| TD-09 | MEDIUM | [Số tiền bigint/decimal chuyển sang JavaScript Number](#td-09) |
| TD-10 | MEDIUM | [Overdue là derived state chỉ cập nhật khi mutation](#td-10) |
| TD-11 | MEDIUM | [Generic CRUD có hard delete và không tự lọc mọi deletedAt](#td-11) |
| TD-12 | MEDIUM | [Generic state patch có thể đi ngoài workflow side effects](#td-12) |
| TD-13 | MEDIUM | [Portal filesystem write không có cleanup khi metadata save lỗi](#td-13) |
| TD-14 | MEDIUM | [Global error/filter và logger có nguy cơ lộ chi tiết/PII](#td-14) |
| TD-15 | MEDIUM | [CORS fallback mở và Swagger chưa có app-level bảo vệ riêng](#td-15) |
| TD-16 | MEDIUM | [Source registry và lịch sử migrations dễ drift khi regenerate/replay](#td-16) |
| TD-17 | LOW | [Utility cũ dễ gây hiểu nhầm transaction/soft delete](#td-17) |
| TD-18 | LOW | [Broad service coupling và kích thước lớn](#td-18) |
| TD-19 | LOW | [Read helper có query-per-file và aggregation lookups tuyến tính](#td-19) |
| TD-20 | LOW | [Response shape và tài liệu cũ chưa đồng nhất](#td-20) |

<a id="td-01"></a>

## TD-01 — HIGH — Import row không atomic dù báo created/skipped theo row

**Vị trí/bằng chứng:** [StudentImportService.processRow](../../src/modules/student-import/student-import.service.ts#L100); [CrmService.execute](../../src/crm/crm.service.ts#L1192).

**Nguyên nhân:** processRow gọi create nhiều lần, mỗi lần transaction riêng; catch lỗi row và guardian rồi tiếp tục. Không có transaction chung bao trọn row và truyền manager xuống toàn bộ lệnh.

**Ảnh hưởng:** Row báo skipped có thể đã tạo student/account/guardian/enrollment. Retry thấy duplicate code có thể không hoàn tất các bước còn thiếu. Branch outer transaction không tự rollback vì lỗi đã bị catch.

**Đề xuất:** Thiết kế một transaction/savepoint cho mỗi row, mọi write dùng cùng manager; rollback row trước khi ghi skipped. Thêm kiểm thử lỗi giữa chừng và retry/idempotency. Không tự đổi hành vi import trong task tài liệu.

**Mức kiểm chứng:** Đã xác minh đường gọi tĩnh; chưa tái hiện DB runtime.

<a id="td-02"></a>

## TD-02 — HIGH — Mật khẩu khởi tạo cố định dùng chung trong provisioning

**Vị trí/bằng chứng:** [CrmService.create](../../src/crm/crm.service.ts#L344); [CrmService.createStudentAccount](../../src/crm/crm.service.ts#L473); [CrmService.createClassTeacher](../../src/crm/crm.service.ts#L38).

**Nguyên nhân:** Các hằng mật khẩu khởi tạo trong source được hash rồi dùng cho student/teacher accounts; chưa thấy forced first-login change/activation challenge.

**Ảnh hưởng:** Nếu tài khoản được cấp và email có thể biết, giá trị bootstrap dùng chung làm tăng nguy cơ account takeover. Hash an toàn không loại bỏ vấn đề mật khẩu đầu vào dùng chung.

**Đề xuất:** Dùng activation/reset flow có thời hạn hoặc password ngẫu nhiên riêng; yêu cầu đổi trước truy cập dữ liệu. Không ghi giá trị credential vào tài liệu.

**Mức kiểm chứng:** Hành vi provisioning xác minh trong source; chưa biết vận hành có bước thay mật khẩu ngoài hệ thống.

<a id="td-03"></a>

## TD-03 — HIGH — Zoom token signer chưa kiểm quyền session/host theo nghiệp vụ

**Vị trí/bằng chứng:** [src/modules/zoom-token/zoom-token.controller.ts](../../src/modules/zoom-token/zoom-token.controller.ts); [ZoomTokenService.create](../../src/modules/zoom-token/zoom-token.service.ts#L10); [src/modules/zoom-token/dto/create-zoom-token.dto.ts](../../src/modules/zoom-token/dto/create-zoom-token.dto.ts).

**Nguyên nhân:** Route có global JWT nhưng không Permission/Roles/assignment check; signer nhận sessionName, role 0/1 và userIdentity từ DTO, không nhận authenticated user để đối chiếu lớp.

**Ảnh hưởng:** Authenticated user hợp lệ có thể xin SDK JWT với host role cho session name tự chọn nếu Zoom credentials được cấu hình. Chưa kiểm chứng provider/session runtime.

**Đề xuất:** Derive session/identity/role từ schedule và quyền hiện tại, reuse authorizeSchedule/host rules hoặc giới hạn endpoint theo sản phẩm Zoom thực sự cần.

**Mức kiểm chứng:** Thiếu object-level authorization xác minh source; khả năng tác động thực phụ thuộc provider config.

<a id="td-04"></a>

## TD-04 — HIGH — Thiếu app-level brute-force protection cho public login

**Vị trí/bằng chứng:** [src/modules/auth/auth.controller.ts](../../src/modules/auth/auth.controller.ts); [AuthService.login](../../src/modules/auth/auth.service.ts#L92); [src/app.module.ts](../../src/app.module.ts); [package.json](../../package.json).

**Nguyên nhân:** Không thấy throttler/rate-limit/failed-login lockout được đăng ký; login public thực hiện bcrypt và truy vấn DB.

**Ảnh hưởng:** Credential guessing và tốn CPU/DB nếu public deployment không có protection ở proxy/WAF. Không khẳng định hạ tầng hiện tại thiếu rate limiting vì chưa kiểm proxy.

**Đề xuất:** Xác minh proxy/WAF trước; bổ sung throttling theo identity/IP và observability phù hợp, không làm account enumeration.

**Mức kiểm chứng:** Source thiếu cơ chế; deployment chưa xác minh.

<a id="td-05"></a>

## TD-05 — MEDIUM — Aggregate tài chính có khả năng stale khi concurrent mutation

**Vị trí/bằng chứng:** [CrmService.recalculateFinance](../../src/crm/crm.service.ts#L1101); [CrmService.recalculateFromResource](../../src/crm/crm.service.ts#L1075).

**Nguyên nhân:** Đọc transaction và SUM nhiều bảng rồi repo.save, không thấy pessimistic lock ledger transaction trước khi child mutation/recalc. Transaction riêng không đủ chứng minh serializable aggregate với concurrent writes.

**Ảnh hưởng:** Có khả năng tổng paid/refund/debt cuối cùng không phản ánh đầy đủ concurrent child writes. Đây là rủi ro isolation cần test, chưa phải lỗi runtime đã tái hiện.

**Đề xuất:** Serialize mutations/recalc trên finance_transaction bằng row lock theo thứ tự ổn định, hoặc thiết kế atomic aggregate phù hợp; kiểm thử hai payment/refund concurrent.

**Mức kiểm chứng:** Rủi ro suy ra từ source và transaction semantics; chưa stress test.

<a id="td-06"></a>

## TD-06 — MEDIUM — Nhiều snapshot đọc nguyên collection và tính trong memory

**Vị trí/bằng chứng:** [WorkspaceService.snapshot](../../src/modules/workspace/workspace.service.ts#L162); [SystemSettingsService.snapshot](../../src/modules/system-settings/system-settings.service.ts#L66); [PortalService.snapshot](../../src/modules/portal/portal.service.ts#L93); [CrmDashboardService.getDashboard](../../src/modules/dashboard/crm-dashboard.service.ts#L23).

**Nguyên nhân:** Repository.find/raw result lấy nhiều hàng theo scope; Workspace metrics và dashboard projections xử lý arrays trong process. Không có pagination tổng thể hoặc time-window bắt buộc trên các snapshot này.

**Ảnh hưởng:** Payload/heap/CPU và DB reads tăng theo branch; scoped QueryRunner serialize query nên Promise.all không đồng nghĩa parallel DB execution.

**Đề xuất:** Đo cardinality/payload/query plan, phân trang collections và aggregate SQL, chọn field/window phù hợp. Tránh cache không có branch/user key.

**Mức kiểm chứng:** Query shape xác minh source; chưa đo production cardinality/latency.

<a id="td-07"></a>

## TD-07 — MEDIUM — Duplicate attendance workflow có khác timestamp semantics

**Vị trí/bằng chứng:** [PortalService.attendance](../../src/modules/portal/portal.service.ts#L664); [WorkspaceService.attendance](../../src/modules/workspace/workspace.service.ts#L199).

**Nguyên nhân:** Hai implementation cập nhật cùng attendance_record và portal_record. Portal đặt checkedInAt mới; workspace giữ old.checkedInAt.

**Ảnh hưởng:** Chỉnh attendance từ hai role có thể cho timestamp khác kỳ vọng. Dual representation có mục đích, nhưng logic duplicate dễ drift.

**Đề xuất:** Xác nhận nghĩa checkedInAt và yêu cầu giữ lịch sử; sau đó chia sẻ domain operation có actor authorization tách biệt. Không xóa một representation chỉ vì trùng student/schedule.

**Mức kiểm chứng:** Khác biệt xác minh trong source.

<a id="td-08"></a>

## TD-08 — MEDIUM — Enrollment expiry/status chưa được enforce thống nhất tại cổng học tập

**Vị trí/bằng chứng:** [PortalService.context](../../src/modules/portal/portal.service.ts#L52); [LiveClassroomService.authorizeSchedule](../../src/modules/live-classroom/live-classroom.service.ts#L364); [StudentOperationsService.extend](../../src/modules/student/student-operations.service.ts#L266).

**Nguyên nhân:** Các read membership dùng isCurrent=true; predicate này không kiểm expiresAt hoặc enrollment.status. Student active check là lớp bảo vệ khác.

**Ảnh hưởng:** Student vẫn active có thể giữ access theo current link dù expiry đã qua, nếu business yêu cầu chặn theo expiry. Chưa kết luận đây là bug vì quy tắc grace/renewal chưa được xác nhận.

**Đề xuất:** Chốt policy expiry/grace/status, dùng chung membership helper ở portal/library/classroom và kiểm thử boundary dates.

**Mức kiểm chứng:** Predicate xác minh; yêu cầu nghiệp vụ expiry cần làm rõ khi sửa.

<a id="td-09"></a>

## TD-09 — MEDIUM — Số tiền bigint/decimal chuyển sang JavaScript Number

**Vị trí/bằng chứng:** [CrmService.validateValue](../../src/crm/crm.service.ts#L905); [CrmService.recalculateFinance](../../src/crm/crm.service.ts#L1101); [src/modules/finance-transaction/finance-transaction.entity.ts](../../src/modules/finance-transaction/finance-transaction.entity.ts).

**Nguyên nhân:** DB bigint và aggregate string được Number(...) để validate/tính; không thấy guard safe-integer cho money bigint.

**Ảnh hưởng:** Ngoài Number.MAX_SAFE_INTEGER có thể mất precision; decimal cũng có rounding binary. Không có bằng chứng dữ liệu hiện tại đạt giới hạn đó.

**Đề xuất:** Đặt giới hạn domain rõ và validate safe integer cho đơn vị tiền nhỏ nhất, hoặc dùng decimal/bigint serialization thống nhất khi cần; tránh đổi kiểu API tùy tiện.

**Mức kiểm chứng:** Source xác minh; magnitude thực tế chưa biết.

<a id="td-10"></a>

## TD-10 — MEDIUM — Overdue là derived state chỉ cập nhật khi mutation

**Vị trí/bằng chứng:** [CrmService.recalculateFinance](../../src/crm/crm.service.ts#L1101); [src/modules/debt-schedule/debt-schedule.service.ts](../../src/modules/debt-schedule/debt-schedule.service.ts).

**Nguyên nhân:** Recalculate chạy khi resource liên quan được ghi; không tìm thấy cron hoặc scheduler. Nhánh partial không tự chuyển overdue theo logic hiện tại.

**Ảnh hưởng:** Ngày dueDate trôi qua có thể làm status persisted lệch clock hiện tại cho record không có mutation; dashboard đọc status có thể khác tính theo ngày.

**Đề xuất:** Xác nhận định nghĩa debt/partial/overdue, chọn tính tại read hoặc background job idempotent; không tự thêm cron trước khi chốt contract.

**Mức kiểm chứng:** Cách tính xác minh source; chưa đọc trạng thái DB live.

<a id="td-11"></a>

## TD-11 — MEDIUM — Generic CRUD có hard delete và không tự lọc mọi deletedAt

**Vị trí/bằng chứng:** [CrmService.remove](../../src/crm/crm.service.ts#L783); [CrmService.findAll](../../src/crm/crm.service.ts#L588); [PotentialCandidateService.remove](../../src/modules/potential-candidate/potential-candidate.service.ts#L356).

**Nguyên nhân:** remove dùng repo.remove trong khi candidate remove đặt deletedAt; generic findAll không thêm deletedAt IS NULL mặc định cho Column thường. Nhiều FK có CASCADE.

**Ảnh hưởng:** Consumer dùng nhầm generic DELETE có thể xóa dữ liệu con/lịch sử, hoặc list hiển thị record soft-deleted nếu không lọc riêng.

**Đề xuất:** Lập delete policy từng domain, giữ lifecycle/audit khi cần, thống nhất default visibility; kiểm FK cascade trước khi thay API semantics.

**Mức kiểm chứng:** Source xác minh; chưa thực hiện destructive request.

<a id="td-12"></a>

## TD-12 — MEDIUM — Generic state patch có thể đi ngoài workflow side effects

**Vị trí/bằng chứng:** [CrmService.update](../../src/crm/crm.service.ts#L670); [CrmService.validateBusinessRules](../../src/crm/crm.service.ts#L1022); [StudentOperationsService.changeStatus](../../src/modules/student/student-operations.service.ts#L94); [StudentOperationsService.transfer](../../src/modules/student/student-operations.service.ts#L160).

**Nguyên nhân:** Resource CRUD cho phép status/isCurrent và nhiều scalar fields qua registry, trong khi operations riêng có history/audit/capacity/transition validation. Không có một state machine chung bao tất cả write paths.

**Ảnh hưởng:** Người có permission ghi có thể tạo trạng thái không đồng bộ enrollment/student/history bằng đường generic. Đây là integrity boundary, không khẳng định auth bypass.

**Đề xuất:** Quy định trường chỉ workflow mới được ghi, gom invariant vào domain operation/constraint và giữ tương thích consumer đã dùng CRUD.

**Mức kiểm chứng:** Đường ghi xác minh source; cần kiểm toàn bộ consumer trước khi giới hạn.

<a id="td-13"></a>

## TD-13 — MEDIUM — Portal filesystem write không có cleanup khi metadata save lỗi

**Vị trí/bằng chứng:** [PortalService.upload](../../src/modules/portal/portal.service.ts#L854); [LessonLibraryService.upload](../../src/modules/lesson-library/lesson-library.service.ts#L218).

**Nguyên nhân:** Portal writeFile rồi repository.save, không có catch unlink; library đã có cleanup nếu save asset thất bại. DB/filesystem không cùng atomic transaction.

**Ảnh hưởng:** File orphan khi DB/RLS save hoặc outer transaction commit lỗi; storage tăng và khó reconcile. Library cleanup cục bộ cũng không bao mọi outer transaction failure.

**Đề xuất:** Dùng staging/finalize và cleanup/reconciliation policy; cân nhắc retention khi xóa metadata, không xóa byte thư viện trái chủ đích backup.

**Mức kiểm chứng:** Write order xác minh source; chưa kiểm storage thật.

<a id="td-14"></a>

## TD-14 — MEDIUM — Global error/filter và logger có nguy cơ lộ chi tiết/PII

**Vị trí/bằng chứng:** [src/common/filter/all-exceptions.filter.ts](../../src/common/filter/all-exceptions.filter.ts); [src/common/utils/sanitize-data.util.ts](../../src/common/utils/sanitize-data.util.ts); [src/common/middleware/request-logger-middleware.ts](../../src/common/middleware/request-logger-middleware.ts); [src/common/interceptors/response-logger.interceptor.ts](../../src/common/interceptors/response-logger.interceptor.ts).

**Nguyên nhân:** Unhandled Error.message đưa vào HTTP 500 response; logger ghi body/response sau masking exact field-name. Masker không phải schema allowlist cho mọi dạng credential/PII.

**Ảnh hưởng:** Thông tin implementation/DB path có thể ra client; dữ liệu student/contact có thể vào logs dù password/token chuẩn đã được mask. Không khẳng định đã có secret leak.

**Đề xuất:** Public 500 message thống nhất, internal correlation ID; log allowlist/redaction theo schema và retention/access policy.

**Mức kiểm chứng:** Source xác minh; chưa đọc log chứa dữ liệu thực.

<a id="td-15"></a>

## TD-15 — MEDIUM — CORS fallback mở và Swagger chưa có app-level bảo vệ riêng

**Vị trí/bằng chứng:** [src/main.ts](../../src/main.ts); [src/realtime/updates.gateway.ts](../../src/realtime/updates.gateway.ts); [src/modules/portal/lesson-progress.gateway.ts](../../src/modules/portal/lesson-progress.gateway.ts).

**Nguyên nhân:** HTTP origin=true khi CORS_ORIGIN rỗng, credentials=true; gateways origin=true. Swagger route tạo trực tiếp. JWT vẫn bắt buộc cho protected API.

**Ảnh hưởng:** Origin policy rộng hơn mong muốn và tài liệu API có thể truy cập công khai. CORS không thay authentication; chưa kết luận dữ liệu tự bị đọc cross-origin hoặc proxy không bảo vệ docs.

**Đề xuất:** Validate explicit origins theo environment và chọn policy docs/auth/network; kiểm handshake clients trước khi thay gateway CORS.

**Mức kiểm chứng:** Config source xác minh; exposure production chưa kiểm.

<a id="td-16"></a>

## TD-16 — MEDIUM — Source registry và lịch sử migrations dễ drift khi regenerate/replay

**Vị trí/bằng chứng:** [src/database/migrations/1760000000000-InitialCrmSchema.ts](../../src/database/migrations/1760000000000-InitialCrmSchema.ts); [src/crm/crm.resources.ts](../../src/crm/crm.resources.ts); [src/modules/entities.ts](../../src/modules/entities.ts); [scripts/generate-crud.mjs](../../scripts/generate-crud.mjs).

**Nguyên nhân:** Initial migration import registry hiện tại; entity có migration-owned columns/index như tokenVersion, scope và normalized email không được biểu diễn đầy đủ trong CRUD resource columns. Nhiều module đã có custom methods.

**Ảnh hưởng:** Fresh bootstrap/replay có thể khác upgraded DB; chạy generator không review có thể ghi đè customization hoặc mất model metadata.

**Đề xuất:** Kiểm thử replay cô lập và upgrade paths ở task riêng; định nghĩa schema ownership rõ, snapshot migration lịch sử cho thay đổi tương lai, review generated diff.

**Mức kiểm chứng:** Dependency xác minh source; chưa chạy replay nên không báo migration đã fail.

<a id="td-17"></a>

## TD-17 — LOW — Utility cũ dễ gây hiểu nhầm transaction/soft delete

**Vị trí/bằng chứng:** [BaseService](../../src/common/sql/base.service.ts) (đã khôi phục làm contract chung); `AuthorizationMiddleware` (đã xoá vì không được đăng ký).

**Nguyên nhân:** Implementation BaseService cũ không truyền manager và delete chỉ cập nhật updatedBy; các điểm này đã được sửa khi chuẩn hoá lớp nền. AuthorizationMiddleware không được AppModule apply.

**Ảnh hưởng trước khi sửa:** Các helper cũ dễ gây hiểu nhầm transaction/delete/auth. BaseService hiện là lớp nền bắt buộc; callback manager và các alias xoá đã được chuẩn hoá.

**Đã xử lý:** Khôi phục và chuẩn hoá BaseService làm lớp nền dùng chung; xoá transaction.utils và AuthorizationMiddleware rời không có caller. Dùng AuthGuard và TypeORM transaction API hiện tại.

**Mức kiểm chứng:** Test kiến trúc kiểm tra mọi service kế thừa BaseService; integration test xác minh CRUD, RLS và rollback qua callback manager.

<a id="td-18"></a>

## TD-18 — LOW — Broad service coupling và kích thước lớn

**Vị trí/bằng chứng:** [src/crm/crm.service.ts](../../src/crm/crm.service.ts); [src/modules/portal/portal.service.ts](../../src/modules/portal/portal.service.ts); [WorkspaceService.createSchedules](../../src/modules/workspace/workspace.service.ts#L101); [src/modules/lesson-library/lesson-library.module.ts](../../src/modules/lesson-library/lesson-library.module.ts).

**Nguyên nhân:** CrmService 1206 dòng và PortalService 954 dòng theo snapshot; CRUD và nhiều invariant cùng service. Workspace tự new CrmService, Library đăng ký PortalService riêng thay import exported provider.

**Ảnh hưởng:** Thay constructor/provider hoặc invariant dễ tác động nhiều workflow và tạo khác biệt instance/lifecycle. Không có bằng chứng cycle module tĩnh.

**Đề xuất:** Ưu tiên sửa invariant theo domain có test trước; khi cần mở rộng mới tách operation/provider exports có mục đích, không refactor hàng loạt.

**Mức kiểm chứng:** Source xác minh; đây là maintainability risk.

<a id="td-19"></a>

## TD-19 — LOW — Read helper có query-per-file và aggregation lookups tuyến tính

**Vị trí/bằng chứng:** [PortalService.ownFiles](../../src/modules/portal/portal.service.ts#L840); [StudentService.withAccountInfo](../../src/modules/student/student.service.ts#L62); [PortalService.file](../../src/modules/portal/portal.service.ts#L880).

**Nguyên nhân:** ownFiles lặp tối đa 10 ID và existsBy từng file; withAccountInfo đã batch DB bằng In nhưng tìm account bằng Array.find cho từng student; file của người khác có thể tải snapshot lớn để authorize.

**Ảnh hưởng:** ownFiles là bounded N queries, không phải N+1 toàn bộ student list. Array.find là CPU O(n*m), không phải DB N+1. Download permission có overhead dataset.

**Đề xuất:** Batch ownership lookup, dùng Map cho account mapping và query exists theo association cho file permission khi profiling chứng minh cần.

**Mức kiểm chứng:** Query/call shape xác minh source; chưa đo latency.

<a id="td-20"></a>

## TD-20 — LOW — Response shape và tài liệu cũ chưa đồng nhất

**Vị trí/bằng chứng:** [src/common/interceptors/success-response.interceptor.ts](../../src/common/interceptors/success-response.interceptor.ts); [CrmService.findAll](../../src/crm/crm.service.ts#L588); [LessonLibraryService.list](../../src/modules/lesson-library/lesson-library.service.ts#L82); [CrmService.create](../../src/crm/crm.service.ts#L344); [CrmService.recalculateFinance](../../src/crm/crm.service.ts#L1101).

**Nguyên nhân:** CRUD pagination dùng data, library/lesson list dùng items; success envelope bọc thêm cấp data. Finance create/save trả object ban đầu trong khi recalc đọc/save object riêng; Swagger type không phải runtime projection.

**Ảnh hưởng:** Client dễ đọc sai nesting hoặc dùng aggregate stale ngay sau mutation. Overview/ERD cũ còn số 49 trước khi cập nhật index trong task này.

**Đề xuất:** Document contract thực tế và refetch khi cần aggregate mới; chỉ chuẩn hóa/version response khi có kế hoạch cập nhật consumer. Không sửa API trong task tài liệu.

**Mức kiểm chứng:** Shape xác minh source; chưa gọi HTTP live.

## Những kết luận chưa đủ bằng chứng

- Không phát hiện cycle trong graph Nest module imports tĩnh; chưa chứng minh toàn bộ TypeScript/DI/runtime không có cycle.
- Không kết luận API/table UNUSED vì chưa kiểm toàn bộ external consumer và database.
- Không khẳng định thiếu index trên DB thực tế: dictionary có index source/migration, chưa có EXPLAIN hoặc introspection. Các predicate JSONB, class_ids array overlap, ILIKE và ownerId/parentId/kind của portal đáng profiling; chỉ thêm index sau khi đo.
- Không coi teacher-plan/publication, appointment snapshot, finance aggregates hoặc dual attendance là duplicate không cần thiết. Mục đích và consistency phải được xác nhận trước normalization.
- Không có version vulnerability audit/CVE verification, load test, penetration test, production query plan hoặc database data-quality audit trong lần tài liệu hóa.
- 30 spec file trong src và e2e root tồn tại không đồng nghĩa 355 endpoint đã có coverage đầy đủ. Test root e2e chỉ dựng AppController/AppService, không phải full AppModule smoke test.
