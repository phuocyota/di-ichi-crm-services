# Tạo tài khoản học sinh cùng học viên

## Tạo tài khoản cho học viên cũ

- Danh sách và hồ sơ CRM có nút **Tạo tài khoản** cho admin khi học viên chưa có user liên kết.
- Điều kiện hiển thị dựa trên `hasAccount` do backend trả về, không suy luận từ email trống.
- Admin nhập email; API tạo user `ACTIVE`, role `student`, mật khẩu ban đầu `123456` và cập nhật email học viên trong cùng transaction.
- `POST /student/:id/account`, body `{ "email": "student@example.com" }`, cần JWT admin và quyền `student.update`.
- API trả `{studentId, accountId, email, userType: "STUDENT"}`; không trả hash/mật khẩu.
- Email trùng hoặc học viên đã có tài khoản trả `409`. Không tạo lại hay reset mật khẩu hiện có. Học viên đã xóa mềm trả `404`.
- `GET /student` và `GET /student/:id` trả thêm `hasAccount`, `accountId`, `loginEmail` để cập nhật giao diện.
- Tạo tài khoản không thay đổi trạng thái học viên. Học viên vẫn cần ở trạng thái `active` để đăng nhập.
- Không tạo hàng loạt tài khoản cũ và không sửa dữ liệu live khi cập nhật source.
- Kiểm tra CRM: `node scripts/verify-student-accounts.mjs` (API adapter và render, không ghi dữ liệu live).

## Tạo học viên

`POST /student` bắt buộc `email` đúng định dạng. Email được trim và chuyển thành chữ thường.
Nếu email đã thuộc một tài khoản khác (kể cả khác chữ hoa/thường), API trả `409`.

Trong một transaction backend thực hiện:

1. Tạo student và giữ nguyên logic Sale phụ trách.
2. Tạo user liên kết `studentId`, trạng thái `ACTIVE`, email trùng email học viên.
3. Hash mật khẩu ban đầu `123456` bằng bcrypt, không lưu plaintext.
4. Gắn user_role với role code `student`, tên `Học sinh`.

Lỗi ở bất kỳ bước nào làm rollback cả transaction. API không tự tạo user cho học viên đã tồn tại.
Response student giữ contract hiện tại; không trả hash/mật khẩu.
Khi sửa email học viên, email của user liên kết được cập nhật trong cùng transaction.
UserType JWT sau đăng nhập bằng `/auth/student/login` là `STUDENT`.
Luồng login vẫn yêu cầu student ở trạng thái `active` như trước.

Form CRM đã yêu cầu Email đăng nhập và thông báo mật khẩu ban đầu.
Import Excel cần thêm cột `Email` hoặc `Email học viên`; thiếu/sai email sẽ báo lỗi cho dòng đó.
Import vẫn giữ cơ chế lưu riêng guardian/enrollment/finance hiện có; chỉ student + user + role là một giao dịch nguyên tử.

## Student đổi mật khẩu

Student LMS có mục `Đổi mật khẩu` trên Header, route `/profile`.

`POST /auth/student/change-password` cần Bearer JWT của học sinh:

```json
{ "currentPassword": "<mật khẩu hiện tại>", "newPassword": "<mật khẩu mới>" }
```

Mật khẩu mới ít nhất 8 ký tự, tối đa 72 byte để phù hợp bcrypt. Backend kiểm tra tài khoản hoạt động,
mật khẩu cũ và loại người dùng. Chỉ thay hash khi giá trị hash hiện tại chưa bị thay đổi đồng thời.
Response: `{ "success": true, "message": "Thành công", "data": { "changed": true } }`.
Frontend xác nhận mật khẩu mới trước khi gửi và chỉ báo thành công khi API thành công.
Các trường password được che trong log request/response.

## Cập nhật xác thực và email

- Tất cả API tạo/sửa user đều kiểm tra email, trim và chuyển về chữ thường.
- Migration `1793404800000-HardenAccountIdentity` tạo unique index theo `LOWER(BTRIM(email))`, chuẩn hóa email cũ và thêm cột `user.token_version`.
- Migration dừng trước khi đổi dữ liệu nếu có các tài khoản trùng email sau chuẩn hóa. Không tự gộp hoặc xóa tài khoản.
- Token mới chứa `tokenVersion`; token cũ không có trường này được xem là phiên bản 0 để tương thích dữ liệu hiện hành.
- Học sinh đổi mật khẩu hoặc admin đặt lại mật khẩu sẽ tăng phiên bản trong cùng thao tác lưu hash. API từ chối token phiên bản cũ.
- Cả login chung và student login đều chặn học viên có `deletedAt`.
- Sai mật khẩu hiện tại khi đổi mật khẩu trả `400`; token hết hạn/bị thu hồi trả `401`.
- Student LMS chuyển về trang đăng nhập sau đổi mật khẩu thành công, hoặc khi API trả `401` cho phiên hết hạn. Tab khác cũng nhận thay đổi đăng xuất qua sự kiện storage.

Triển khai backend trước Student LMS. `deploy.sh` chạy migrations trước khi reload PM2.
Nếu triển khai thủ công, chạy `npm run migration:run` trước khi khởi động bản backend mới.
Thư mục upload và mật khẩu ban đầu `123456` giữ nguyên.
Chưa chạy migration hoặc sửa dữ liệu production trong lần thay đổi source này.

Truy vấn chỉ đọc để tìm email trùng trước khi triển khai:

```sql
SELECT LOWER(BTRIM(email)) AS login_email, COUNT(*) AS accounts,
       ARRAY_AGG(id) AS account_ids
FROM "user"
GROUP BY LOWER(BTRIM(email))
HAVING COUNT(*) > 1;
```
