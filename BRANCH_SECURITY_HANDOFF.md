# Giới hạn tài khoản theo chi nhánh

## Hành vi

`ADMIN` là quản trị chi nhánh. API lấy chi nhánh hiện tại từ hồ sơ nhân sự trong DB, kiểm tra trạng thái tài khoản/nhân sự/chi nhánh và từ chối JWT giữ chi nhánh hoặc loại tài khoản cũ. Dữ liệu đọc, thống kê, tạo, sửa, xóa và các ID liên kết đều chịu PostgreSQL Row-Level Security trên 56 bảng entity hiện tại. Mỗi HTTP request dùng một transaction với `crm.branch_id` chỉ tồn tại trong transaction; các request đồng thời không dùng chung phạm vi.

Giới hạn áp dụng cho mọi người dùng đã đăng nhập, gồm giáo viên, học sinh và nhân viên được admin cấp quyền. `SUPER_ADMIN` là loại tài khoản riêng; chỉ được dùng khi hồ sơ nhân sự có đúng loại này và tài khoản còn vai trò `super_admin`. Vai trò `super_admin` cũ trên một nhân sự `ADMIN` không còn cấp quyền toàn hệ thống. Migration bỏ liên kết vượt quyền cũ và gắn vai trò `branch_admin` cho ADMIN.

Admin chi nhánh không được tạo chi nhánh mới, chuyển quyền sở hữu bản ghi, cấp SUPER_ADMIN hoặc sửa/xóa vai trò dùng chung. Các vai trò chuẩn và danh sách permission hệ thống được đọc để phân quyền. Các danh mục nghiệp vụ chưa xác định được chi nhánh sẽ bị ẩn, không tự động chia sẻ cho tất cả chi nhánh. Chức năng LiveKit vẫn ngoài phạm vi triển khai tính năng.

## Trạng thái triển khai

Source và kiểm thử cục bộ đã có; chưa áp dụng migration hoặc triển khai backend production trong phiên này. `admin.demo@di-ichi.edu.vn` chưa được tạo. Không cấp ADMIN toàn hệ thống để thay thế.

## Triển khai

1. Backup DB và kiểm tra quyền sở hữu bảng. Migration `1793491200000-EnforceAdminBranchScope` cần tài khoản sở hữu các bảng nghiệp vụ và quyền tạo schema `branch_security`. Kết nối `.env` hiện tại dùng `dev_user`, không có các quyền DDL cần thiết; không chạy migration bằng tài khoản này.
2. Kiểm tra các quan hệ dữ liệu cũ: migration suy ra chi nhánh từ `branch_id`, FK, người tạo và quan hệ lớp/phòng/khóa. Khi phát hiện liên kết chéo chi nhánh hoặc FK chưa hỗ trợ, migration dừng và rollback; cần thống nhất cách sở hữu dữ liệu trước khi chạy lại. Không tùy tiện chuyển dữ liệu thật để làm migration thành công.
3. Chạy backend bằng DB role không phải superuser và không có `BYPASSRLS`, có quyền CRUD cần thiết trên bảng nghiệp vụ. Nên tách role migration và runtime. `branch_security.ready()` từ chối runtime role bỏ qua RLS. Không bật lại TypeORM `synchronize`: đã tắt để giữ các cột và policy do migration quản lý.
4. Build, chạy migration bằng kết nối chủ sở hữu bảng, rồi reload toàn bộ worker backend với kết nối runtime phù hợp. Nếu dùng `deploy.sh`, phải chuẩn bị riêng kết nối migration/runtime trước khi chạy; script hiện dùng chung `.env`.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd test -- --runInBand
npm.cmd run test:branch-db
npm.cmd run test:branch-http
# Với cấu hình DB của role migration trên server:
npm.cmd run migration:run
# Sau đó reload PM2 với cấu hình DB runtime phù hợp.
```

Kiểm tra `GET /auth/security-capabilities` trả `adminBranchScope: "postgres-rls-v1"`, `ready: true` trên backend đã reload. Nếu chưa sẵn sàng, các request cần phạm vi chi nhánh trả lỗi thay vì trả dữ liệu toàn hệ thống. Sau thay đổi role/chi nhánh, người dùng cần đăng nhập lại. Migration không có down tự động vì tắt bảo vệ sẽ mở lại truy cập chéo chi nhánh.

## Tạo admin Demo sau triển khai

```powershell
node scripts/create-demo-branch-admin.cjs
node scripts/create-demo-branch-admin.cjs --apply
```

Script mặc định chỉ kiểm tra. `--apply` chỉ tạo khi API production và DB xác nhận bảo vệ đã sẵn sàng; gắn ADMIN vào `DEMO-BR-001` và `branch_admin`, tạo mật khẩu ngẫu nhiên, kiểm tra sau commit rồi đăng nhập thật để xác nhận chỉ thấy Demo và không đọc được Đà Lạt. Chỉ in mật khẩu sau khi tất cả kiểm tra thành công. Nếu kiểm tra sau tạo thất bại, script thử thu hồi đúng tài khoản vừa tạo và báo kết quả, không ghi đè tài khoản tồn tại. Không đưa mật khẩu vào Git hoặc tài liệu.

## Bằng chứng kiểm thử

Ngày 31/10/2026: backend build thành công; ESLint trên toàn bộ file TypeScript thay đổi không có lỗi; 24 suite/144 test Jest đạt; 38 kiểm tra DB và 21 kiểm tra HTTP đạt trên 56 entity; CRM lint/build thành công. Kiểm tra production chỉ đọc xác nhận backend chưa sẵn sàng, script không tạo tài khoản (`committed: false`).

Hai script sử dụng PostgreSQL chạy cục bộ qua [PGlite](https://pglite.dev/docs/), không kết nối DB production. `test:branch-db` kiểm tra policy/trigger, liên kết FK/JSON, chống cấp quyền toàn hệ thống và xóa phạm vi sau transaction. `test:branch-http` dựng toàn bộ 56 entity qua TypeORM và gọi các controller thật của Nest, gồm đọc danh sách, thống kê, mutation, batch, request đồng thời, tài khoản được phân quyền và portal giáo viên. Kiểm thử cục bộ không thay thế xác minh migration và đăng nhập trên server.
