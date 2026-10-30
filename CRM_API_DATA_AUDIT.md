# Rà soát dữ liệu runtime: CRM, Teacher, Student

Phạm vi: `Di_ichi_CRM`, `Di-Ichi-Teacher`, `Di-Ichi-Student-LMS` và backend này. LiveKit tiếp tục được hoãn. Không chạy migration, không sửa dữ liệu production trong lần làm này.

## Màn hình và nguồn dữ liệu

| Màn | API runtime |
| --- | --- |
| CRM Dashboard / ứng viên | `/dashboard/crm` và API ứng viên/Sale hiện hành |
| Tổng quan, danh sách, hồ sơ học viên | `/student/summary`, `/student/:id/profile`, CRUD/import/nghiệp vụ học viên hiện hành |
| Khóa học / lớp / điểm | CRUD khóa học, lớp, bảng liên kết và điểm; tải đầy đủ các trang |
| Tổng quan và hồ sơ giáo viên | `GET /workspace/staff`; CRUD nhân sự, chứng chỉ, phân công lớp |
| Phụ huynh và tổng quan | `GET /workspace/parents`; CRUD `/student-guardian`; lịch sử chăm sóc qua workspace records |
| Lịch học / tổng quan lịch | `GET /workspace/schedule`; CRUD lịch; `POST /workspace/schedules` tạo lịch lặp trong một transaction |
| Điểm danh từ lịch | `POST /workspace/schedules/:id/attendance`, đồng bộ `attendance_record` và portal attendance |
| Tài chính / doanh thu / công nợ | `GET /workspace/finance`; thanh toán qua `/payment`, hủy qua PATCH; số tiền tổng hợp từ dữ liệu thực |
| Marketing & Sale | `GET /workspace/marketing`; CRUD nguồn/chiến dịch qua `/workspace/records`; liên kết nguồn/chiến dịch trong metadata `student.note`, giữ các metadata cũ |
| Báo cáo tổng quan và các bảng chi tiết | `GET /workspace/reports`; thống kê và biểu đồ lấy từ dữ liệu thực |
| Thông báo CRM | `GET /workspace/notifications`, `PATCH /workspace/notifications/:id/read`, `PATCH /workspace/notifications/read-all` |
| Gửi thông báo nội bộ / nhắc học phí | `POST /workspace/notify`, chọn đúng một `studentId`, `classId` hoặc `staffId`; chỉ báo đã tạo thông báo nội bộ sau khi lưu DB |
| Cài đặt hệ thống | `/system-settings` và các mutation đã tích hợp |
| Teacher và Student | `/portal/snapshot`, các mutation `/portal`, API xác thực/đổi mật khẩu hiện hành |

## Quy tắc dữ liệu

- Các workspace quản trị yêu cầu tài khoản ADMIN. Thông báo cá nhân chỉ đọc/đánh dấu trên userId lấy từ JWT, không nhận userId tùy ý từ frontend.
- Không trả passwordHash/tokenVersion trong workspace snapshot. Tải đầy đủ các bảng liên quan để tránh nhầm trang đầu thành toàn bộ dữ liệu.
- Doanh thu hiển thị là tổng thanh toán `successful`, không cộng giao dịch pending/cancelled/reversed. Công nợ/phải thu dùng trường tính toán đang lưu trong finance_transaction, không tự thay bằng số mẫu. Giờ giảng trong báo cáo là giờ đã lên lịch; KPI giờ đã dạy dùng buổi có trạng thái checked.
- Không suy diễn điểm đánh giá, chấm công giáo viên hoặc KPI chưa được ghi nhận thành một con số. Các trường chưa có dữ liệu hiện chưa cập nhật/rỗng. API workspace records cho phép lưu nguồn, chiến dịch, chăm sóc, nghỉ giáo viên, chấm công và KPI; không tự sinh bản ghi mẫu. Tab chấm công đọc records loại staff-attendance; teacher-leave/staff-kpi/staff-attendance bắt buộc tham chiếu nhân viên thực, care bắt buộc khớp phụ huynh-học viên.
- Các màn dùng loading, empty, lỗi và thử lại. Nếu lần tải lại lỗi sau khi lưu thành công, thông báo rõ đã lưu để tránh gửi lại mutation. Danh sách đã tải trước đó chỉ được giữ lại với cảnh báo.
- Form lịch gửi UUID thật của lớp/giáo viên/phòng/cơ sở. Lịch lặp yêu cầu nhập số buổi; không giả định số buổi từ khóa học khi schema chưa có trường đó.
- Xuất Excel lấy dữ liệu đã tải từ API; in/lưu PDF dùng hộp thoại in của trình duyệt. Không báo đã gửi email/SMS, phát hành hóa đơn hay in xong khi chưa có dịch vụ tương ứng.
- Ba mục Tài chính, Marketing & Sale, Báo cáo vẫn ẩn trên sidebar theo yêu cầu trước; truy cập route trực tiếp đã dùng API.

## Migration và triển khai

Migration mới: `1793491200000-CreateCrmWorkspaceRecord.ts` tạo bảng `crm_workspace_record` và index theo kind. Dùng `npm run migration:run` theo deploy.sh hiện có, rồi khởi động/reload backend trước khi mở frontend mới. TypeORM theo dõi migration đã chạy; không tạo dữ liệu mẫu.

Đây là thay đổi source và kiểm thử cô lập. Chưa xác minh transaction bằng tài khoản thật trên localhost hoặc production.

## Kiểm tra

- Backend: Jest toàn bộ, kiểm tra build và eslint các file thay đổi. Suite workspace chạy với pg-mem, Nest HTTP, ValidationPipe và AuthGuard: quyền truy cập, tổng hợp tiền, lưu/sửa/xóa records, thông báo theo chủ sở hữu, lịch lặp, điểm danh sau reload.
- CRM: lint/build; `node scripts/verify-api-workspaces.mjs` dùng jsdom từ repo Teacher bên cạnh và HTTP adapter, chạy tương tác lưu-thực-tải-lại trên React; các script verify Student/SystemSettings hiện có được giữ lại.
- Teacher/Student: build và bộ Vitest hiện hành. Dữ liệu trong test là fixture kiểm thử, không phải nguồn fallback runtime.
- `node scripts/audit-runtime-data.cjs`: duyệt import tĩnh/dynamic từ entrypoint của ba frontend. CRM hiện chỉ còn nhập nhãn/kiểu trạng thái/tabs từ students.js và cấu hình navigation; Teacher/Student không nhập datas ở các màn runtime. Chạy kiểm tra sẽ fail khi có import datas khác trong cây runtime. Các component/dataset giao diện cũ không được router dùng vẫn còn trong source, nhưng không được dùng làm dữ liệu hiển thị hay fallback.
