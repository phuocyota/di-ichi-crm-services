# Lớp học và lịch dự kiến

`POST /class` nhận `weeklySchedule: [{weekday,startTime,endTime}]` (0=CN, 1=T2) và `repeatUntilEnd: boolean`. Không cần giáo viên hoặc phòng. Khi bật lặp, backend tính mọi buổi từ `startDate` đến hết `endDate` theo giờ Việt Nam và lưu vào `class.planned_schedule` cùng lớp/lịch tuần trong một transaction. Giới hạn 21 khung giờ/tuần, 1040 buổi dự kiến, khoảng ngày tối đa 10 năm. Sai lịch/không có ngày khớp thì không lưu lớp dở dang.

`GET /class`, `GET /class/:id`, workspace snapshot trả `plannedSchedule: {repeatUntilEnd,startDate,endDate,weeklySchedule,sessions:[{startAt,endAt}]}` hoặc `null` cho lớp cũ. Ngày buổi học dạng ISO UTC. Sửa ngày lớp thì backend tính lại kế hoạch đang lưu. Không cho client tự ghi đè JSON kế hoạch. Áp dụng quyền chi nhánh của lớp.

CRM truyền lựa chọn lặp, hiển thị số buổi ở danh sách và chi tiết lớp. Màn Tạo lịch học lấy lịch dự kiến khi chọn lớp; người dùng chọn giáo viên rồi tạo các buổi chính thức qua API batch hiện có (tối đa 104 buổi/lần). Kế hoạch chưa tạo record `schedule`, chưa gửi nhắc dạy hay chấm công. Đổi kế hoạch không tự thay các buổi chính thức đã tạo.

## Triển khai

1. Chạy migration `1793664000000-AddClassPlannedSchedule` bằng tài khoản migration: `npm.cmd run migration:run`.
2. Cập nhật backend, sau đó frontend CRM. Không cần sửa quyền RLS hay cấp giáo viên giả.
3. Kiểm tra tạo lớp Demo không chọn giáo viên, mở lại chi tiết xem các buổi dự kiến; tạo lịch chính thức sau khi phân công giáo viên.

Kiểm thử local: `node scripts/verify-branch-http.cjs` (PostgreSQL/PGlite, JWT/HTTP/RLS), Jest `class-schedule-plan.spec.ts crm.service.spec.ts workspace.service.spec.ts`; CRM `node scripts/verify-class-plans.mjs` và `node scripts/verify-schedule-patterns.mjs`. Các bài này không ghi production. Migration/deploy production chưa được thực hiện trong lượt thay đổi này.
