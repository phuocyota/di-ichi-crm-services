# Teacher / Student Portal

Các màn nghiệp vụ Teacher và Student sử dụng `/portal/*`. LiveKit giữ nguyên các API riêng.
Bearer JWT bắt buộc. Backend đọc lại tài khoản, kiểm tra trạng thái và xác định staff/student từ tài khoản;
không dùng ID do frontend gửi để xác định người đăng nhập.

## Khởi chạy / triển khai

1. Build và triển khai backend trước hai frontend.
2. Chạy migration `npm run migration:run` để tạo `portal_record` (migration `1793318400000-AddPortalRecord`).
   Source hiện cũng bật TypeORM synchronize; chưa thay đổi cơ chế này trong lần tích hợp.
3. Cấu hình `PORTAL_UPLOAD_DIR` tới thư mục lưu trữ bền vững, có quyền ghi; mặc định `uploads/portal`.
   Giữ thư mục này qua các lần deploy và sao lưu cùng database. Nếu chạy nhiều instance phải dùng cùng filesystem lưu trữ.
4. Cấu hình `VITE_API_URL` của cả hai FE bằng origin backend, không thêm `/api/v1`.
   CORS_ORIGIN cần cho phép origin Teacher nếu server đặt danh sách origin riêng.
5. Teacher phải có staff loại `TEACHER` và `class_staff`; Student phải có student active và enrollment hiện hành.
   Không seed dữ liệu mẫu khi khởi chạy. Lớp chưa được phân công/đăng ký sẽ trả danh sách rỗng.

## Contract

Response JSON dùng interceptor chung `{success, message, data}`. Các collection trong snapshot là mảng;
không dùng contract `/api/v1`, `/me`, `/quiz-attempts` cũ trong tài liệu Student.

| Method | URL | Chức năng |
| --- | --- | --- |
| GET | `/portal/snapshot` | Hồ sơ, lớp, khóa, lịch, học sinh, enrollment, bài tập, bài nộp, điểm, chứng chỉ, tài liệu, thông báo, record, metadata tệp được phép truy cập |
| POST / PATCH | `/portal/records`, `/portal/records/:id` | Tạo/sửa lesson, quiz, exam, material, discussion, report, feedback |
| DELETE | `/portal/records/:id` | Xóa nội dung chưa có record con/lượt làm/tiến độ |
| POST / PATCH | `/portal/homework`, `/portal/homework/:id` | Giao/sửa bài tập: classId, title, deadline, note |
| DELETE | `/portal/homework/:id` | Chỉ xóa bài tập chưa có bài nộp |
| POST | `/portal/homework/:id/submissions` | Student nộp/nộp lại: fileIds, note; identity lấy từ JWT |
| PATCH | `/portal/submissions/:id/grade` | Teacher lưu điểm /100, note, returned; Student chỉ thấy điểm sau trả bài |
| POST / PATCH | `/portal/scores`, `/portal/scores/:id` | Điểm thủ công theo DTO score; backend xác định lại teacherId và kiểm tra enrollment |
| PATCH | `/portal/schedules/:id/attendance` | studentId, status: present / late / excused / absent; đồng bộ presence sang attendance_record |
| POST | `/portal/quizzes/:id/attempts` | Bắt đầu/tiếp tục quiz hoặc exam; thời gian và identity do backend xác định |
| PATCH | `/portal/attempts/:id/answers` | Lưu answers: mảng index đáp án; -1 là chưa trả lời |
| POST | `/portal/attempts/:id/submit` | Chấm và lưu server; nộp lại cùng attempt không đổi điểm |
| PATCH | `/portal/lessons/:id/progress` | percent 0..100; không giảm tiến độ đã lưu |
| POST | `/portal/files` | multipart field `file`, tối đa 50 MB/tệp; không phải API chỉ lưu metadata |
| GET | `/portal/files/:id` | Tải bytes sau kiểm tra quyền; tệp cũ storageKey là HTTP(S) được redirect |
| PATCH | `/portal/notifications/:id/read` | Đánh dấu thông báo của chính tài khoản |

Record body: `{classId, kind, ownerId?, parentId?, content}`. Content có title, body, published.
Lesson/material thêm URL HTTP(S) hoặc fileId đã upload. Quiz/exam thêm duration (1..180 phút),
opensAt/closesAt tùy chọn, questions (1..100 câu): `{prompt, options, answer}`; answer là index bắt đầu từ 0.
Backend loại answer khỏi response Student. Không sửa đề đã có lượt làm.
Report có parentId là schedule thuộc lớp; feedback có ownerId là student thuộc lớp.
Teacher viết nội dung lớp được phân công; Student chỉ được viết/sửa thảo luận của mình.

## Dữ liệu và giới hạn

- Dùng bảng CRM hiện có cho homework, homework_submission, score, enrollment, schedule, certificate và document.
  `portal_record` lưu nội dung học tập bổ sung, bài làm quiz, tiến độ, trạng thái điểm danh và liên kết file bài nộp.
- Upload mới lưu bytes vào thư mục portal. Tệp cũ có storageKey nội bộ của hệ thống lưu trữ khác cần URL/download adapter
  tương ứng; API trả lỗi rõ ràng nếu chưa có mapping, không trả link giả.
- Thành tích ở FE thể hiện bài học hoàn thành, lượt quiz và điểm thực tế; không hiển thị XP/streak/huy hiệu mẫu.
- Các component/datas cũ được giữ để tham khảo nhưng không nằm trong cây import từ main.jsx của hai app.
  Các màn nghiệp vụ hiện dùng component portal chung, có thay đổi bố cục so với bản demo.
- Snapshot chưa phân trang; cần chia nhỏ theo resource nếu số lượng dữ liệu mỗi giáo viên tăng lớn.
- Không tự deploy, chạy migration trên DB live, hay tạo tài khoản/dữ liệu nguồn trong lần sửa source này.

## Kiểm tra

`npm test -- --runInBand portal.service.spec.ts crm.service.spec.ts auth.service.spec.ts`
kiểm tra database mô phỏng PostgreSQL và HTTP Nest: scope, nộp/trả bài, file bytes, chấm quiz, thời gian,
điểm danh, tiến độ, validation, auth. Đây không phải bằng chứng API/DB production đã được nâng cấp.

Hai frontend: `npm test -- --configLoader runner` và `npm run build`.
Không có đường fallback sang mock khi API lỗi.
