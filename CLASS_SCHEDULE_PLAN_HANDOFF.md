# Lớp học và lịch dự kiến

`POST /class` nhận `weeklySchedule: [{weekday,startTime,endTime}]` (0=CN, 1=T2) và `repeatUntilEnd: boolean`. Không cần giáo viên hoặc phòng. Khi bật lặp, backend tính mọi buổi từ `startDate` đến hết `endDate` theo giờ Việt Nam và lưu vào `class.planned_schedule` cùng lớp/lịch tuần trong một transaction. Giới hạn 21 khung giờ/tuần, 1040 buổi dự kiến, khoảng ngày tối đa 10 năm. Sai lịch/không có ngày khớp thì không lưu lớp dở dang.

`GET /class`, `GET /class/:id`, workspace snapshot trả `plannedSchedule: {repeatUntilEnd,startDate,endDate,weeklySchedule,sessions:[{startAt,endAt}]}` hoặc `null` cho lớp cũ. Ngày buổi học dạng ISO UTC. Sửa ngày lớp thì backend tính lại kế hoạch đang lưu. Không cho client tự ghi đè JSON kế hoạch. Áp dụng quyền chi nhánh của lớp.

CRM truyền lựa chọn lặp, hiển thị số buổi ở danh sách và chi tiết lớp. Màn Tạo lịch học lấy lịch dự kiến khi chọn lớp; người dùng chọn giáo viên rồi tạo các buổi chính thức qua API batch hiện có (tối đa 104 buổi/lần). Kế hoạch chưa tạo record `schedule`, chưa gửi nhắc dạy hay chấm công. Đổi kế hoạch không tự thay các buổi chính thức đã tạo.

## Chuyển lịch dự kiến sang thực tế

Trong chi tiết lớp, nút **Chuyển sang lịch học thực tế** mở xem trước từ `GET /class/:id/planned-schedules/preview`. Chọn giáo viên đang hoạt động cùng cơ sở, phòng không bắt buộc; xác nhận qua `POST /class/:id/planned-schedules/convert` với `{teacherId,roomId,planKey}`. Chỉ admin được chuyển, theo phạm vi chi nhánh. `planKey` là hash bản kế hoạch đọc từ server; kế hoạch đổi trong lúc xác nhận trả 409 để tải lại.

Backend khóa tài nguyên theo thứ tự giáo viên/phòng/lớp (cùng thứ tự với các lần ghi lịch thông thường), kiểm tra trùng lớp/giáo viên/phòng và lưu toàn bộ buổi mới trong một transaction. Buổi cùng lớp, cùng thời gian đã có record được giữ nguyên, kể cả đã hủy; gọi lại hoặc hai lần chuyển đồng thời không nhân bản. Khi có buổi mới, backend đồng thời tạo liên kết giáo viên và phòng với lớp, để giáo viên thấy lịch qua portal. Một buổi bị trùng thì rollback mọi buổi mới của lần chuyển. Trả `{classId,total,created,alreadyExisting}`. Không tự đổi lịch đã có sang giáo viên vừa chọn. Không cần migration bổ sung ngoài `planned_schedule` bên dưới.

## Triển khai

### Cảnh báo thiếu giáo viên và tạo nhanh

`GET /workspace/schedule-alerts` chỉ dành cho admin, áp dụng RLS chi nhánh; trả các lớp đang/sắp học (kể cả đủ sĩ số) có lịch tuần/dự kiến nhưng chưa có giáo viên đang hoạt động qua `class_staff` hoặc các buổi chưa hủy. Đây là cảnh báo công việc lấy từ dữ liệu hiện tại, tách khỏi thông báo có trạng thái đã đọc. Tự hết sau khi phân công, giáo viên ngừng hoạt động thì cảnh báo hiện lại. Popover admin có tab Cần phân công, badge và liên kết `/courses?classId=...` mở đúng chi tiết lớp. Đọc tất cả không che các cảnh báo chưa xử lý.

Dấu **+** cạnh Giáo viên trong chi tiết lớp mở hộp thoại tạo hồ sơ giáo viên. `POST /class/:id/teachers/quick-create` nhận `{requestId,name,code?,phone?,email?,assignToClass}`; cơ sở/type/status lấy từ lớp và server, không nhận từ client. Chỉ admin được tạo nhanh. Tạo hồ sơ và liên kết lớp trong một transaction, `requestId` dùng làm ID hồ sơ để thử lại không sinh bản trùng. Không tạo tài khoản đăng nhập trong thao tác này, giao diện có ghi rõ. UI giữ lớp đang xem, cập nhật tên giáo viên/quan hệ từ kết quả thật và yêu cầu chuông thông báo tải lại cảnh báo.

1. Chạy migration `1793664000000-AddClassPlannedSchedule` bằng tài khoản migration: `npm.cmd run migration:run`.
2. Cập nhật backend, sau đó frontend CRM. Không cần sửa quyền RLS hay cấp giáo viên giả.
3. Kiểm tra tạo lớp Demo không chọn giáo viên, mở lại chi tiết xem các buổi dự kiến; tạo lịch chính thức sau khi phân công giáo viên.

Kiểm thử local: `node scripts/verify-branch-http.cjs` (PostgreSQL/PGlite, JWT/HTTP/RLS), Jest `class-schedule-plan.spec.ts crm.service.spec.ts workspace.service.spec.ts`; CRM `node scripts/verify-class-plans.mjs` và `node scripts/verify-schedule-patterns.mjs`. Các bài này không ghi production. Migration/deploy production chưa được thực hiện trong lượt thay đổi này.
