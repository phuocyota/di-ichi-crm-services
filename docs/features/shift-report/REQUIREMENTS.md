# Shift Report Management — Requirements

Trạng thái: **DESIGN PROPOSAL — chờ review, chưa triển khai**. Ngày đối chiếu: 04/11/2026. Index: [Gap analysis](GAP_ANALYSIS.md), [Database](DATABASE_DESIGN.md), [Backend](BACKEND_DESIGN.md), [API](API_CONTRACT.md), [Implementation plan](IMPLEMENTATION_PLAN.md).

## 1. Mục tiêu và phạm vi

Nhân viên báo cáo kết quả một ngày/ca, giữ bản nháp, submit, nhận yêu cầu sửa và được Leader duyệt. Dữ liệu có trong CRM được tổng hợp với nghĩa đo lường chính xác; dữ liệu chưa có được nhập thủ công. Bản đã gửi là snapshot lịch sử, không tự thay đổi khi CRM, template, tên nhân viên hoặc bộ phận đổi.

Đây là thiết kế Backend. Không tạo entity/module/migration thực tế, sửa business logic, chạy migration, cài package, ghi DB hoặc deploy. Tất cả table, DTO, permission và endpoint mới được nêu trong bộ tài liệu này đều là **đề xuất**, chưa tồn tại trong API hiện tại.

Nguồn nền: [System overview](../../system/SYSTEM_OVERVIEW.md), [Business flows](../../system/BUSINESS_FLOWS.md), [Authorization](../../system/AUTHORIZATION.md). Các kết luận reuse được xác minh lại theo [evidence catalog](GAP_ANALYSIS.md#evidence).

## 2. Actors và quyền đề xuất

| Actor | Phạm vi |
|---|---|
| Nhân viên | Account active liên kết staff active; tạo/sửa/gửi report của mình; xem lịch sử của mình trong branch hiện được phép |
| Leader | Không phải UserType mới. Nhân viên được cấp `shiftReport.read`, `shiftReport.readDepartment`, `shiftReport.review`; đọc/duyệt report đã gửi thuộc bộ phận hiện tại của Leader trong cùng branch |
| Người đọc báo cáo bộ phận/branch | Có scope permission tương ứng; không tự có quyền duyệt hoặc sửa draft |
| ADMIN | Theo source được bypass resource permission, nhưng chỉ branch của mình; được duyệt các bộ phận trong branch, không tự duyệt report của mình |
| SUPER_ADMIN | Giữ cơ chế hệ thống hiện tại; phải chọn branch cụ thể khi thao tác feature, không được tự duyệt hoặc sửa report của người khác |
| Người nhận bàn giao | Cùng branch, được chỉ định staff hoặc thuộc department nhận; chỉ thấy projection bàn giao của mình, không được đọc toàn bộ report theo quyền nhận bàn giao |

Student hoặc account không có staff không được dùng feature. `staff.departmentId` hiện nullable; không suy đoán department từ staff.type, position.name hoặc role.name. Nhân viên chưa có department hợp lệ nhận lỗi nghiệp vụ `SHIFT_REPORT_DEPARTMENT_REQUIRED` khi tạo report.

Bằng chứng: [StaffEntity](../../../src/modules/staff/staff.entity.ts), [UserType](../../../src/common/enum/user-type.enum.ts), [PermissionGuard](../../../src/crm/permission.guard.ts), [role links](../../../src/modules/user-role/user-role.entity.ts). Quyền department/Leader mới là policy cần xây dựng; source hiện chưa có hierarchy này.

## 3. Functional requirements và acceptance criteria

| ID | Requirement | Acceptance criteria |
|---|---|---|
| SR-01 | Report theo ngày và ca | Một report cho mỗi branch + staff + workDate + shiftCode, bất kể chọn template nào; không dùng account ID làm employee key |
| SR-02 | Draft và cập nhật | Draft được lưu thiếu nội dung bắt buộc; chỉnh sửa có expectedVersion chống lost update; draft của người khác không xuất hiện trong list/detail/statistics |
| SR-03 | Submit | Chỉ owner; đủ các mục template yêu cầu, reference hợp lệ, ca kết thúc, KPI đủ provenance; submit tạo revision snapshot trong cùng transaction |
| SR-04 | Công việc và kết quả | Danh sách task có stable ID, nội dung, planned/actual result, trạng thái completed/partial/not_done và lý do nếu chưa xong; không bắt buộc tạo work-item table |
| SR-05 | KPI bộ phận | Template định nghĩa metric key/unit/target/mode/rules; template Sale, CSKH và bộ phận khác có version riêng; không so sánh metric khác nghĩa chỉ vì cùng tên hiển thị |
| SR-06 | Hybrid KPI | MANUAL / AUTO / HYBRID; automatic value do server tính; số 0 khác unavailable; manual override/fallback chỉ khi template cho phép và có lý do |
| SR-07 | Khách hàng cần chăm sóc | Tham chiếu student/guardian CRM khi có quyền; hoặc subject manual khi chưa có CRM record; có lý do, next action, dueAt; không tạo customer table trùng |
| SR-08 | Bàn giao | Item có nội dung, target staff hoặc target department, ngày/ca nhận và priority; inbox chỉ trả phần được nhận, đánh dấu revision và trạng thái duyệt |
| SR-09 | Kế hoạch ca sau | Lưu mục tiêu/công việc dự kiến và target day/shift; có thể tham chiếu item bàn giao cũ bằng report/revision/item ID, không tự sửa báo cáo cũ |
| SR-10 | Đánh giá cuối ca | Self-assessment theo rubric template; reviewer đánh giá/comment trên đúng revision; không biến phần tự đánh giá thành điểm do Leader xác nhận |
| SR-11 | Duyệt/yêu cầu sửa | submitted → approved hoặc changes_requested; yêu cầu sửa bắt buộc comment; không tự duyệt kể cả ADMIN/SUPER_ADMIN; quyết định gắn revision, actor và timestamp |
| SR-12 | Thống kê | Filter theo workDate, shiftCode, department, staff, template và status; default KPI totals từ latest approved revision; một report không bị tính nhiều lần do submit lại |
| SR-13 | Nhiều mẫu | Published definition bất biến; bản mới là template row có version mới; draft report pin template version; published/retired template vẫn render được lịch sử |
| SR-14 | History và concurrency | CRM thay đổi không sửa revision cũ; stale expectedVersion hoặc hai reviewer đồng thời chỉ một lệnh thành công; retry cùng command key không tạo thêm revision/notification |

## 4. Lifecycle được khuyến nghị

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> submitted: submit / revision 1
  submitted --> changes_requested: reviewer yêu cầu sửa
  changes_requested --> changes_requested: owner sửa draft
  changes_requested --> submitted: resubmit / revision n+1
  submitted --> approved: reviewer approve
  approved --> [*]
```

- `submitted` và `approved` không cho sửa nội dung. `approved` terminal trong v1; chưa có reopen hoặc chỉnh report đã duyệt.
- Bản sửa sau changes_requested nằm ở draft payload; Leader tiếp tục thấy revision đã gửi trước đó, không xem live edits chưa submit.
- Thông tin subject/department/template được pin lúc tạo. Owner chuyển department sau đó không làm report cũ đổi department; reviewer phải có scope department của report. Đổi branch không cấp quyền lịch sử ngoài branch đang được phép.
- Trước lần submit đầu, owner được đổi workDate/shiftCode trong cùng template pin nếu hợp lệ và không trùng report khác. Từ lần gửi đầu tiên các dimension này bất biến.
- Không có DELETE report/submission trong v1. Không thêm approval engine nhiều cấp hoặc cơ chế ký số khi chưa có nhu cầu.

## 5. Ca làm việc và thời gian

**Giả định để review, chưa phải quy tắc đã tồn tại:** timezone cố định `Asia/Ho_Chi_Minh`; các ca do published template định nghĩa bằng shiftCode, label, startLocal, endLocal, endDayOffset (0 hoặc 1). shiftCode là định danh branch dùng ổn định qua template version, không phải label có thể sửa.

- `workDate` là ngày bắt đầu ca theo timezone nghiệp vụ. Ca 22:00–06:00 có endDayOffset=1; mọi timestamp thực tế lưu UTC timestamptz.
- Cửa sổ KPI là `[periodStartAt, periodEndAt)`, tránh đếm hai lần bản ghi đúng thời điểm giao ca.
- Tạo draft cho ngày hiện tại hoặc tối đa 7 ngày trước (đề xuất `maxBackfillDays=7` trong template); không tạo report tương lai. Kế hoạch ca sau có thể là ngày tương lai.
- Chỉ submit sau periodEndAt và trước hạn `periodEndAt + maxBackfillDays`; response lỗi rõ, không sửa workDate thành ngày hiện tại để lách rule.
- Chưa có staff shift roster để xác nhận nhân viên thực sự được xếp ca; v1 xác minh ca hợp lệ theo template, không tuyên bố đã tích hợp chấm công. Chưa suy luận “nhân viên thiếu report” vì chưa có lịch ca phải báo cáo.
- Handover target day/shift do người lập chọn; không tự đoán người trực ca sau.

Source có `schedule` dành cho buổi học và workspace `staff-attendance` dạng JSONB, không phải employee shift roster: [ScheduleEntity](../../../src/modules/schedule/schedule.entity.ts), [Workspace DTO](../../../src/modules/workspace/workspace.dto.ts).

## 6. KPI: ngữ nghĩa và lịch sử

V1 chỉ bật automatic adapter khi có đủ source và attribution/time semantics. Các metric có thể hỗ trợ là số student records, appointment records, care records do account ghi trong ca; successful payment records có created_at trong ca, kèm amount. Đây là **thao tác ghi nhận CRM**, không mặc nhiên là số cuộc gọi, conversion hoặc tiền thực thu đúng giờ ca.

`payment.paid_at` là date, `enrollment.enrolled_at` là date; không đủ tự phân bổ doanh thu/ghi danh thực tế cho hai ca cùng ngày. `student.assigned_sale_user_id` là assignment hiện tại, không chứng minh owner lúc phát sinh. Calls, tư vấn hoàn tất, CSKH xử lý thực tế, revenue thực thu theo ca và conversion historical mặc định manual/UNKNOWN cho tới khi có event data phù hợp. [PaymentEntity](../../../src/modules/payment/payment.entity.ts), [EnrollmentEntity](../../../src/modules/enrollment/enrollment.entity.ts), [CRM Dashboard](../../../src/modules/dashboard/crm-dashboard.service.ts).

Mỗi revision lưu manual input, raw automatic observation, effective value, unit, target, override reason, adapter/query definition version, observation time và source provenance. Không ghi đè raw observation bằng số người dùng nhập. Submit lại tạo snapshot mới; revision trước giữ nguyên. Backfill tính theo source còn tồn tại lúc submit, không giả là truy vấn time-travel về cuối ca.

## 7. Bàn giao và chăm sóc: boundary

Report ghi nhận follow-up/hand-over/planning; nó không tự tạo student, care record, appointment, payment hoặc thay Sale assignment. Nếu người dùng thực sự thực hiện CSKH, dùng workflow CRM hiện hữu trong task tương ứng. Việc có tên khách trong report không phải bằng chứng đã liên hệ.

Handover inbox là read projection từ latest submitted revision, có thể chưa được duyệt. Item nhận từ revision cũ được gắn superseded khi có bản mới; không coi notification là bản bàn giao chuẩn. V1 không có nhận việc/acknowledgement/completion workflow; khi cần những trạng thái độc lập này mới đánh giá tách handover/work-item table.

## 8. Non-functional requirements

- Tenant scope + employee/department object authorization trên mọi list/detail/revision/statistics/preview/reference/inbox, không chỉ trên controller.
- Atomic submit/review + row locks + optimistic version; audit và in-app notification cùng transaction; không gửi email/SMS chưa có adapter.
- Bản report/revision render từ snapshot; CRM FK là reference, không là nguồn tên/giá trị lịch sử duy nhất.
- Pagination page/size ≤100; statistics giới hạn 366 ngày; list không tải toàn bộ Workspace snapshot. Numeric KPI dùng decimal string, money không chuyển qua JS Number.
- Draft/template definition mỗi object ≤64 KiB UTF-8; submission snapshot ≤256 KiB. Các giới hạn cụ thể xem API; không trả lỗi SQL/raw credential.
- Realtime dùng bus sẵn có, chỉ invalidation, không gửi report content vào branch room. Poll/refetch API vẫn là nguồn dữ liệu có quyền.

## 9. Những quyết định cần review

| Chủ đề chưa xác minh | Mặc định thiết kế |
|---|---|
| Tên/giờ ca, timezone chi nhánh | Asia/Ho_Chi_Minh và shift definition trong template; không có ca mẫu hard-code thành nghiệp vụ |
| Hạn nộp/backfill | 7 ngày, template cấu hình; không cho nộp trước cuối ca |
| Leader có phụ trách nhiều bộ phận không | V1 cùng department hiện tại + review permission; chưa có delegation/hierarchy |
| KPI Sale/CSKH, target và scoring | Bộ metric ở GAP_ANALYSIS là đề xuất kỹ thuật; chưa xác nhận business KPI chính thức |
| Department hiện hữu đã được gán đủ/correct RLS chưa | Phải kiểm read-only trước triển khai; staff không có department bị chặn tạo |
| Handover có bắt buộc acknowledgement không | V1 chỉ ghi nhận và inbox; nếu bắt buộc ack, cần mở rộng model trước code |
| Report approved có cần reopen không | V1 terminal; nghiệp vụ sửa sau duyệt chưa được xác nhận |

Không cần dừng hỏi để hoàn thành thiết kế; các giả định trên được giữ rõ để review trước khi code. Database thực tế chưa xác minh: không có `.env` và không có đủ DB target trong execution environment; không thử kết nối vào target suy đoán.
