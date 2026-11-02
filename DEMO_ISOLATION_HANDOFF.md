# Tách dữ liệu demo — 31/10/2026

Đã commit và xác minh sau commit:

- Cơ sở Demo: `DEMO-BR-001`, ID `d6c4e50f-c815-43c0-a7bf-6faab32532c0`.
- Khóa học Demo: `DEMO-COURSE-001`.
- Lớp học Demo 01: `DEMO-CLASS-001`.
- Phòng học Demo: `DEMO-ROOM-001`, liên kết lớp qua `class_room`, phòng thuộc Cơ sở Demo.

## Dọn demo cũ tại Đà Lạt

Người dùng đã xác nhận “Lớp Tin học” và “Nhân viên Đà Lạt” cũng là demo cần xóa.

Đợt cleanup đã xóa 1 lớp (Lớp Tin học), 1 lịch tuần, 1 khóa cũ, 2 nhân sự demo, 2 tài khoản, 2 liên kết vai trò, 1 phòng ban và 1 chức vụ không còn được dùng. Lớp `DEMO-CLASS-DL-001` đã biến mất trước lúc chạy cleanup; không tính bản ghi này vào số lớp do script xóa.

Giữ nguyên 11 học viên Đà Lạt, tài khoản ADMIN-DALAT, hai giáo viên Dương Thúy Vân/Nguyễn Minh Duy và toàn bộ dữ liệu không nằm trong phạm vi xóa. Danh mục Đào tạo/Giáo viên/IELTS/Kids vẫn có người sử dụng nên giữ lại; không cascade xóa hồ sơ thật chỉ vì mã danh mục có tiền tố DEMO.

Backup trước xóa: `C:\Users\Admin\AppData\Local\Temp\di-ichi-dalat-demo-cleanup-1793410019725.json`. File chứa dữ liệu khôi phục và hash tài khoản cũ; không đưa vào Git hoặc chia sẻ công khai.

## Admin giới hạn theo chi nhánh: CHƯA TẠO

Cập nhật: đã bổ sung source giới hạn chi nhánh và các kiểm thử DB/HTTP. Xem `BRANCH_SECURITY_HANDOFF.md` để triển khai migration và tạo admin Demo sau khi backend production sẵn sàng. Nội dung phân tích backend bên dưới ghi nhận trạng thái trước thay đổi này.

`admin.demo@di-ichi.edu.vn` chưa được tạo. Bộ duyệt tự động từ chối phương án ADMIN toàn hệ thống; người dùng đã chọn chỉ cho phép thao tác trong chi nhánh Demo.

Backend hiện có `UserType.ADMIN` bypass PermissionGuard và workspace yêu cầu ADMIN nhưng không scope branch. `branchId` trong JWT mới là thông tin gắn chi nhánh, không phải giới hạn truy cập. Vì vậy gán ADMIN/super_admin rồi chỉ ẩn các chi nhánh trên frontend không đáp ứng yêu cầu và không được thực hiện.

Cần bổ sung phân quyền theo chi nhánh ở backend, lọc cả truy vấn đọc/thống kê và kiểm tra sở hữu ở các mutation/foreign ID; kiểm thử từ chối truy cập Đà Lạt và triển khai backend trước khi kích hoạt tài khoản admin demo. Không cấp quyền toàn hệ thống làm giải pháp tạm.

Script `create-isolated-demo.cjs` chỉ còn tạo dữ liệu, không có chức năng tạo admin. Script `cleanup-dalat-demo-isolation.cjs` có dry-run mặc định, backup và kiểm tra bảo toàn dữ liệu trước/sau commit. Không tự chạy lại cleanup đã hoàn tất.
