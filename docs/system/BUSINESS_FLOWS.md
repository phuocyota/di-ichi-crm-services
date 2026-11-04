# Business flows

Ngày phân tích: 04/11/2026. Mỗi flow là hành vi source, chưa phải kết quả vận hành production. Chi tiết HTTP/DTO xem [API_INVENTORY.md](API_INVENTORY.md), [DTO_CATALOG.md](DTO_CATALOG.md).

## Bản đồ domain

| Domain | Module phối hợp | Dữ liệu chính |
|---|---|---|
| Identity và organization | Auth, SystemSettings, Staff, UserAccount, Role/Permission, Branch/Department/Position/Specialty | user, staff, organization catalogs, role links |
| Lead/Sale/tuyển sinh | PotentialCandidate, CandidateAppointment, Dashboard, Workspace, Student | student, student_guardian, candidate_appointment, assigned_sale_user_id, note metadata |
| Học vụ | Course, Class, ClassStaff/Room/WeeklySchedule, Enrollment, Schedule, StudentOperations | Khóa, lớp, phân công, ghi danh, buổi học |
| Học tập | Portal, Homework/Submission, Score, Certificate, Document, LessonLibrary | Nội dung lớp, bài tập, điểm, chứng chỉ, tài liệu |
| Giáo án và E-learning | LessonPlan, LessonProgress, Elearning trong PortalModule | portal_record theo kind/version/revision |
| Tài chính | FinanceTransaction, Payment, Receipt, Refund, DebtSchedule, discount modules | Khoản phải thu, thu/hoàn tiền, giảm trừ, công nợ |
| Chăm sóc/marketing/nhân sự mở rộng | Workspace | crm_workspace_record và student.note |
| Lớp online | LiveClassroom, LiveKit, Realtime | schedule, participant permission, media sessions, events |
| Notification/reporting/audit | Workspace, Dashboard, Notification, AuditLog, Realtime | In-app notification, aggregate projections, mutation history |

Không có module customer/teacher độc lập: teacher là staff có type TEACHER; lead/candidate dùng student status trial. Các trạng thái CRM bổ sung nằm trong note metadata; không nhầm chúng với enum student.status.

## 1. Login, account và cài đặt

**Input →** LoginDto email/password qua `/auth/login`, `/auth/student/login` hoặc `/auth/staff/login`.

**Processing →** Tìm email không phân biệt hoa/thường, chủ động select hash để bcrypt compare; kiểm account active/locked, quan hệ student/staff và điều kiện từng login flow; userType suy ra từ staff.type hoặc student relation. SUPER_ADMIN cần role super_admin. Sinh deviceId và JWT có tokenVersion, cập nhật lastLoginAt.

**Database →** user, user_role/role, staff/student, branch. Login không ghi auth_session; chưa có refresh/logout flow tích hợp.

**Output →** Access token và identity metadata, fullName theo route; không lưu giá trị token/password vào tài liệu.

Staff login có kiểm branch/staff active trực tiếp; generic login có đường kiểm khác. Mọi protected request sau đó được AuthGuard kiểm account/person/branch và tokenVersion lại. Không mô tả ba login handler là hoàn toàn tương đương. [AuthService](../../src/modules/auth/auth.service.ts), [AuthGuard](../../src/common/guard/auth.guard.ts).

Settings flow: employee DTO → admin + role/branch/identity validation → transaction lưu staff/account và thay role links → audit → trả staff/account IDs. Lock/unlock, reset password và đổi role tăng tokenVersion; ngăn tự khóa account hiện tại. Student change-password kiểm mật khẩu hiện tại, hash mới và optimistic condition theo hash cũ, tăng tokenVersion. [SystemSettingsService](../../src/modules/system-settings/system-settings.service.ts), [AuthService.changeStudentPassword](../../src/modules/auth/auth.service.ts).

## 2. Lead, Sale ownership và lịch hẹn

**Input →** Create/UpdatePotentialCandidateDto, guardian, tuổi/ngày sinh, metadata và sale assignment.

**Processing →** Branch lấy từ account người tạo; sinh mã student có retry unique conflict; normalize birth date và guardian; resolveStudentSale kiểm account Sale active, đúng branch và assignment rules. Non-admin chỉ xem/sửa/xóa hồ sơ thuộc Sale đang đăng nhập. Creator được giữ cho audit, không thay cho assignedSaleUserId.

**Database →** Transaction tạo student status trial + guardians; metadata CRM trong student.note. Xóa candidate đặt deletedAt, khác DELETE CRUD student có hard remove.

**Output →** Candidate/student với guardians và summary/options. Không tự provision student account trong flow candidate này như CrmService.create('student').

[PotentialCandidateService](../../src/modules/potential-candidate/potential-candidate.service.ts), [student-sale.helper.ts](../../src/modules/student/student-sale.helper.ts), [CrmDashboardService](../../src/modules/dashboard/crm-dashboard.service.ts).

Appointment: DTO candidateId optional + branch/customer/phone/room/time/type → branch check + resolve identity từ student/guardian hoặc thông tin trực tiếp → candidate_appointment → response đã map. Type/status dùng enum giá trị tiếng Việt trong DTO/registry. customer/phone/roomName có thể là thông tin lịch hẹn độc lập/snapshot; không kết luận thừa vì đã có student/room. reminderAt là field dữ liệu, chưa có cron gửi reminder. [CandidateAppointmentService](../../src/modules/candidate-appointment/candidate-appointment.service.ts).

## 3. Tạo học viên và import

CRUD student: DTO → chuẩn hóa/kiểm email và Sale → transaction tạo student, linked user, student role membership → trả resource (ẩn các hidden fields). Teacher staff creation qua CrmService cũng có account provisioning. Account email được unique expression index chuẩn hóa. Admin có endpoint tạo account cho học viên chưa có account. [CrmService](../../src/crm/crm.service.ts), [StudentService](../../src/modules/student/student.service.ts).

Import: file Excel tối đa 10 MB tại controller → parse sheet/row → preload class/course/staff → validate email, mã/tên/lớp/level và duplicate code → gọi lần lượt CrmService.create cho student/account, guardian, enrollment, finance_transaction và payment nếu đã trả tiền → summary created/skipped theo row.

**Giới hạn cần giữ nguyên khi đọc kết quả:** không có một transaction bao toàn bộ một row trong StudentImportService. Mỗi create có transaction/savepoint riêng; lỗi sau khi tạo student có thể để lại student/account/guardian dù row được báo skipped. Request branch ngoài cùng có thể vẫn commit vì lỗi row bị catch; SUPER_ADMIN không có outer branch transaction. Guardian error cũng bị catch riêng. Không coi comment “row sub-transaction” là bằng chứng atomicity. [StudentImportService](../../src/modules/student-import/student-import.service.ts), [Excel parser](../../src/modules/student-import/excel-parser.util.ts), [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md).

## 4. Khóa, lớp, mẫu tuần và buổi học

**Input →** Class DTO có courseId, startDate/endDate, weeklySchedule và repeatUntilEnd tùy chọn.

**Processing →** CrmService whitelist và business/FK checks; tối đa 21 slot tuần, weekday hợp lệ và không overlap cùng ngày. Lưu weekly slots; buildClassSchedulePlan tính preview theo lịch tuần và thời gian khóa, lưu plannedSchedule JSONB.

**Database →** class, class_weekly_schedule; chưa đồng nghĩa có row schedule thực tế. class không có branch_id trực tiếp, ownership qua scope_branch_id và các quan hệ nghiệp vụ.

**Output →** Class resource và preview có thể convert. Không tạo bảng “planned sessions” mới cho chức năng đã có JSON plan.

Convert: admin lấy preview → gửi planKey + teacher/room → lock teacher, room, class theo thứ tự dùng chung → kiểm hash preview không đổi, teacher/room active cùng branch → bỏ qua session có cùng start/end đã tồn tại → kiểm overlap teacher/room/class, loại cancelled → tạo schedule upcoming và class_staff/class_room links nếu cần → tổng created/alreadyExisting. Toàn bộ trong transaction. Quick-create teacher dùng requestId để tái nhận diện yêu cầu và có thể gán teacher vào lớp. [ClassService](../../src/modules/class/class.service.ts), [CrmService](../../src/crm/crm.service.ts), [class-schedule-plan.ts](../../src/modules/class/class-schedule-plan.ts).

Create/update `/schedule` và batch `/workspace/schedules` dùng cùng ensureScheduleAvailable: startAt < endAt, không trùng giáo viên/phòng/lớp với lịch chưa cancelled, row locks resource. teacherId là staff.id; class_staff là phân công, không phải lịch dạy của từng session.

## 5. Ghi danh, chuyển lớp, bảo lưu, nghỉ và gia hạn

- **Ghi danh CRUD:** student + class + enrolledAt/status/isCurrent → FK/validation → enrollment. Unique partial index trên student/class khi is_current=true cho phép lưu lịch sử không current.
- **Bảo lưu:** admin, student active, ngày hiệu lực không ở tương lai/không trước lịch sử hoặc ngày ghi danh → lock student → enrollment status reserved (vẫn current), student reserved → student_status_history + audit.
- **Nghỉ học:** admin, student active/reserved → khóa student, validate ngày → enrollment stopped, isCurrent=false, endedAt; student stopped → history + audit.
- **Chuyển lớp:** student active + source enrollment active/current, lớp đích khác/cùng course/cùng branch/nhận học viên/chưa đầy/chưa có current link → lock student/source/target class → source transferred/current=false/endedAt; destination active/current=true, giữ expiry → audit. Branch lớp đích được kiểm từ rooms/staff/schedules hiện có, không chỉ đọc scopeBranchId.
- **Gia hạn:** student active/reserved, current enrollment; hạn mới sau hạn hiện tại (fallback class.endDate), sau hôm nay và không trước enrolledAt → lock và update expiresAt → audit.

Mỗi operation dùng DataSource.transaction và manager repositories. Các thao tác có hiệu lực ngay; không phải scheduler cho ngày tương lai. Generic patch student/enrollment không tự tạo toàn bộ side effect của các workflow này. [StudentOperationsService](../../src/modules/student/student-operations.service.ts), [StudentProfileService](../../src/modules/student/student-profile.service.ts), [EnrollmentEntity](../../src/modules/enrollment/enrollment.entity.ts).

## 6. Portal scope, snapshot và tài liệu

**Input →** JWT Teacher/Student.

**Processing →** Portal.context kiểm account/person active; student lấy enrollments isCurrent=true, teacher lấy tất cả class_staff của staffId (không lọc role teacher). Loại lớp deleted. Portal.scope thêm membership và teacher-only nếu yêu cầu. Snapshot tải các dataset liên quan, lọc theo class/student và visibility; không phải API toàn hệ thống.

**Database →** class/course/enrollment/staff/student, schedule, homework/submission, score/certificate/document/file_object/notification, portal_record.

**Output →** Snapshot dữ liệu cho Teacher/Student. File download phải là uploader hoặc được chia sẻ qua dữ liệu lớp/publication hiện hành. file_object chỉ là metadata; byte portal lưu filesystem ở PORTAL_UPLOAD_DIR. Không mặc định mọi file metadata đều đọc được.

[PortalService.context/scope/snapshot/file](../../src/modules/portal/portal.service.ts). Quy tắc isCurrent trong portal/live classroom không đồng nghĩa đã kiểm expiresAt/status enrollment tại từng read path; xem technical debt.

## 7. Bài tập, bài nộp, điểm và điểm danh

Teacher được phân công tạo/sửa homework cho class; kiểm schedule nếu gắn buổi. Student nộp bài thuộc lớp; trạng thái submitted/late theo deadline; file đính kèm phải thuộc account. Teacher grade kiểm bài/lớp, ghi score/maxScore/note/markedBy. Score service portal kiểm teacher và student của lớp. Không thay bằng gọi CRUD có permission rộng hơn. [PortalService.homework/submit/grade/saveScore](../../src/modules/portal/portal.service.ts).

Attendance có hai entry point: teacher `/portal/schedules/:id/attendance` và admin `/workspace/schedules/:id/attendance`. Input studentId + present/late/absent/excused → kiểm schedule và current enrollment → lock schedule → portal_record(kind attendance, parentId=scheduleId, ownerId=studentId) lưu status; attendance_record lưu presence timestamp cho present/late hoặc xóa presence nếu vắng → trả status. Cả hai representation được cập nhật trong transaction. Teacher path đặt checkedInAt mới mỗi lần; workspace path giữ timestamp cũ nếu đã có. [PortalService.attendance](../../src/modules/portal/portal.service.ts), [WorkspaceService.attendance](../../src/modules/workspace/workspace.service.ts).

## 8. Portal records và quiz/exam

Teacher quản lý lesson/material/quiz/exam/feedback/report; student được viết discussion theo ownership. Service validate title/body, URL/file ownership, thời lượng 1–180 phút, 1–100 câu, 2–8 lựa chọn, đúng chỉ số answer, cửa sổ opens/closes. Feedback owner phải là student enrolled; report parent phải là schedule cùng class. Quiz/exam đã có attempt không được sửa đề. `publicRecord` bỏ đáp án đúng khỏi quiz/exam cho student và bỏ score/correct khi attempt chưa submit. [PortalService.saveRecord/publicRecord](../../src/modules/portal/portal.service.ts).

Start attempt: student thuộc lớp + đề published + trong giờ → lock đề, reuse active attempt nếu có → lưu startedAt/expiresAt/answers. Answer/submit: owner studentId + class scope → lock attempt → kiểm answer index; khi hết giờ giữ đáp án đã lưu, chấm và submit → correct/total/score + server time. Trạng thái expired được xử lý khi có request; không có cron tự submit mọi attempt. Lesson percent progress dùng giá trị max với tiến độ cũ, không lùi khi ghi lại. [PortalService.startAttempt/answers/progress](../../src/modules/portal/portal.service.ts).

## 9. Lesson plan, chia sẻ và tiến độ

Teacher tạo draft của chính mình, được phép classId null. Ready yêu cầu chọn class được phân công và nội dung hợp lệ. Lưu plan/appearance/blocks trong portal_record(kind teacher-plan), có revision/optimistic checks và validate file ownership. Student chỉ đọc plan ready trong lớp hiện tại, editorMode khác elearning. Draft/withdrawn hoặc plan lớp khác không được đọc. [LessonPlanService](../../src/modules/portal/lesson-plan.service.ts).

Student gửi revision + blockId + values → scope + lock plan → kiểm bản ready/chưa đổi revision → gradeAnswer kiểm format → upsert progress theo parentId và userId, giữ answers khác block → summarizeLesson → pg_notify chỉ chứa planId/ownerId để teacher refetch report sau commit. `lesson-progress.ownerId` là user.id, khác attempt/progress/attendance cũ dùng student.id. Không đổi identity loại ID khi reuse. [LessonProgressService](../../src/modules/portal/lesson-progress.service.ts), [lesson-progress.ts](../../src/modules/portal/lesson-progress.ts).

## 10. E-learning publication

Teacher publish source plan của mình với editorMode elearning, class được phân công và revision khớp; mỗi page phải có tên/nội dung, các block đủ dữ liệu. Transaction lock source/publication → lưu portal_record(kind elearning-course) chứa snapshot plan, published=true, courseVersion tăng → student list/read theo lớp và published. Visit kiểm pageId/version, lock course để tránh lost update, lưu set pageIds cho user; progress version cũ không được gộp vào bản mới. Withdraw đặt published=false. Snapshot phục vụ bài đã giao, không phải bản sao thừa có thể xóa tùy ý. [ElearningService](../../src/modules/portal/elearning.service.ts).

## 11. Thư viện bài giảng

Admin → create/update library lesson, classIds và audiences → validate class cùng branch; publish cần class/audience → lưu library_lesson và library_asset (file/link). Teacher/Student list/get cần published, audience chứa userType và classIds giao với scope lớp của user. Upload có allowlist format và giới hạn 100 MB; local storage ở LIBRARY_UPLOAD_DIR. Xóa lesson thu hồi metadata nhưng chủ động giữ byte cho retention/backup. Link chỉ nhận HTTP/HTTPS không có credential trong URL. [LessonLibraryService](../../src/modules/lesson-library/lesson-library.service.ts).

## 12. Tài chính và công nợ

**Input →** finance_transaction hoặc mutation payment/refund/transaction promotion/voucher/scholarship/manual discount.

**Processing →** CrmService validation/FK + transaction → lưu child → recalculate current/previous transaction nếu đổi transactionId → tính lại tổng từ ledger children.

**Database →** finance_transaction và các bảng child; receipt liên kết payment unique, debt_schedule lưu đợt đến hạn. QR payment là metadata/QR content, chưa có provider xác thực thanh toán.

**Output →** Resource đã loại các hidden field theo registry. Chú ý response finance_transaction ở một số mutation là object được save trước recalc; khi cần aggregate mới nhất phải đối chiếu read lại, không suy ra mọi response đã hydrate lại.

```text
promotionAmount   = SUM(transaction_promotion.appliedAmount)
voucherAmount     = SUM(transaction_voucher.appliedAmount)
scholarshipAmount = SUM(transaction_scholarship.appliedAmount)
discountAmount    = SUM(manual_discount.amount)
paidAmount        = SUM(payment.amount WHERE status = successful)
refundedAmount    = SUM(refund.amount WHERE status IN (successful, completed))
payableAmount     = MAX(tuitionFee - các khoản giảm, 0)
debtAmount        = MAX(payableAmount - paidAmount + refundedAmount, 0)
```

Nếu không cancelled: debt=0 → paid; đã thu >0 → partial; còn lại debt; chỉ nhánh debt chuyển overdue khi dueDate đã qua theo clock code. Không có cron tự cập nhật overdue mỗi ngày. Receipt/QR status không tự đồng nghĩa payment successful; không mô tả đã có payment gateway callback. [CrmService.recalculateFromResource/recalculateFinance](../../src/crm/crm.service.ts).

## 13. Workspace, báo cáo, chăm sóc và thông báo

Admin lấy snapshot theo area finance/reports/marketing/parents/staff/schedule → đọc các bảng được whitelist area + workspace records → metrics trong memory → data/records/users/metrics/generatedAt. Báo cáo lấy dữ liệu thực trong source, nhưng snapshot tải nguyên collection theo scope, chưa có pagination tổng thể. [WorkspaceService](../../src/modules/workspace/workspace.service.ts), [workspace.metrics.ts](../../src/modules/workspace/workspace.metrics.ts).

Workspace records hỗ trợ source/campaign/care/teacher-leave/staff-kpi/staff-attendance. Validate nhân viên tồn tại cho loại HR, guardian khớp student cho care, các số budget/cost/target/score không âm, payload giới hạn 32k ký tự; transaction ghi record + audit. Xóa source/campaign kiểm metadata student.note còn tham chiếu. Đây là record nghiệp vụ, không chứng minh đã có approval engine hoặc payroll. [WorkspaceService.saveRecord/removeRecord](../../src/modules/workspace/workspace.service.ts).

Notify chọn đúng một class/student/staff → kiểm target → tìm linked accounts → transaction insert notification → recipientCount/channel in-app. Notifications/read dùng userId JWT. Schedule-alerts tính khi gọi API. MessageJob/Channel/Recipient chỉ có CRUD, chưa thấy email/SMS delivery. [WorkspaceService.notify/notifications/readNotifications/scheduleAlerts](../../src/modules/workspace/workspace.service.ts).

Dashboard CRM lọc explicit Sale assignment; admin có thể chọn Sale/branch trong phạm vi dữ liệu hợp lệ. Dashboard overview/admin và các summary service dùng SQL aggregate/projection khác nhau, không phải tất cả dùng một công thức. [CrmDashboardService](../../src/modules/dashboard/crm-dashboard.service.ts), [DashboardService](../../src/modules/dashboard/dashboard.service.ts).

## 14. Online classroom, media và realtime

Schedule → teacher/student online schedule query → join kiểm account active, current enrollment hoặc schedule teacher/class_staff assignment, không cancelled và trong join window → giáo viên chính tự confirm và mở/tái dùng room; student/teacher khác chờ teacher confirm/room → LiveKit token với permission sources → media kết nối trực tiếp LiveKit.

Roster/permission/kick có kiểm teacher được phép và target student/identity. Kick ngắt session, không phải permanent ban. Webhook raw body + chữ ký → room/participant/recording tracking; room_finished khớp room SID để không đóng phiên mới bởi event cũ. DB failure được trả lỗi để webhook retry. [LiveClassroomService](../../src/modules/live-classroom/live-classroom.service.ts), [LiveKitWebhookService](../../src/modules/livekit/livekit-webhook.service.ts), [LiveKitSessionStoreService](../../src/modules/livekit/livekit-session-store.service.ts).

Socket `/classroom` xử lý join/watch/raise-hand và board events qua authorization riêng; `/updates` chỉ invalidate resource rồi client fetch lại API; `/lesson-progress` cho teacher chủ giáo án. PostgreSQL LISTEN/NOTIFY và PostgresIoAdapter phân phối qua workers. Chưa xác minh browser/media/server thực tế trong lần phân tích. [INTEGRATIONS.md](INTEGRATIONS.md).
