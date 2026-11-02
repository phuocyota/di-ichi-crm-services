# Cài đặt hệ thống

CRM `/system-settings` dùng API thật, không nhập dữ liệu mẫu từ `datas/systemSettings.js`.

Các endpoint yêu cầu JWT của nhân viên ADMIN:

| Method | Endpoint | Chức năng |
| --- | --- | --- |
| GET | `/system-settings` | Nhân viên, tài khoản, danh mục, vai trò, quyền, liên kết và 100 nhật ký gần nhất |
| POST | `/system-settings/employees` | Tạo nhân viên cùng tài khoản và vai trò trong một transaction |
| PATCH | `/system-settings/employees/:id` | Lưu nhân viên, email đăng nhập, trạng thái và vai trò; mật khẩu bỏ trống giữ nguyên |
| PUT | `/system-settings/accounts/:id/roles` | Thay danh sách vai trò của tài khoản nhân viên |
| PATCH | `/system-settings/accounts/:id/lock` | Khóa hoặc mở khóa bằng `{ locked: boolean }` |
| POST | `/system-settings/accounts/:id/password` | Đặt mật khẩu mới bằng `{ password: string }` |
| POST/PATCH | `/system-settings/roles[/:id]` | Tạo/sửa vai trò bằng `{ code, name, permissionIds }` |
| PUT | `/system-settings/roles/:id/permissions` | Thay danh sách quyền bằng `{ permissionIds }` |
| DELETE | `/system-settings/roles/:id` | Xóa vai trò tùy chỉnh chưa được sử dụng |

Email nhân viên bắt buộc, được chuẩn hóa và kiểm tra trùng với mọi tài khoản. Mật khẩu nhân viên mới/đặt lại dài ít nhất 8 ký tự, tối đa 72 byte; được băm bcrypt, không ghi vào nhật ký hay trả về snapshot. Thay mật khẩu, khóa hoặc đổi vai trò/trạng thái thu hồi phiên đăng nhập cũ. Không cho tự khóa/vô hiệu hóa/hạ loại tài khoản ADMIN đang dùng. Tài khoản học sinh tiếp tục dùng luồng riêng và mật khẩu ban đầu `123456` theo yêu cầu trước.

Quyền hiển thị lấy từ permission thực tế trong DB. ADMIN vẫn có toàn quyền theo guard hiện hành. Vai trò `super_admin` và `student` được bảo vệ; học sinh không được gán làm vai trò nhân viên. Danh sách phòng ban/chức vụ/chi nhánh dùng ID thực, không sinh dữ liệu thay thế. Vai trò không có trạng thái/mô tả trong schema nên giao diện chỉ lưu mã/tên/quyền được hỗ trợ.

Frontend dùng apiClient chung (JWT, `/api` proxy hoặc VITE_API_BASE_URL), chỉ báo thành công sau phản hồi mutation; sau đó tải lại snapshot. Có loading, empty, lỗi và thử lại. Nếu lưu thành công nhưng tải lại thất bại, thông báo rõ để tránh tạo lại bản ghi. File kiểm tra CRM: `node scripts/verify-system-settings.mjs` (adapter HTTP + SSR; không ghi DB thật).

Module dùng các bảng hiện có, không thêm migration riêng. Cần chạy backend chứa SystemSettingsModule để frontend gọi được endpoint mới. Build/test cục bộ không chứng minh backend đang chạy hoặc production đã cập nhật.
