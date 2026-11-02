# Thư viện bài giảng

Quản trị quản lý thư viện trong chi nhánh hiện tại. Giáo viên và học sinh chỉ đọc bài giảng đã xuất bản, đúng đối tượng và có ít nhất một lớp đang được liên kết với tài khoản. Chọn lớp và đối tượng là bắt buộc khi xuất bản. Bản nháp và bài ngừng sử dụng không hiển thị cho người học.

## Giao diện

- CRM: `/lesson-library` — tạo, sửa, xóa, phân quyền và xuất bản; thêm/gỡ nhiều tệp hoặc liên kết.
- Teacher: `/thu-vien-bai-giang` — tìm kiếm, đọc và tải bài được cấp quyền.
- Student LMS: `/lesson-library` — truy cập từ liên kết trên thanh đầu trang.
- Lọc theo tên/chủ đề/mô tả, môn học, khối; CRM có thêm lọc trạng thái. Danh sách phân trang trên API, 12 bài/trang.
- Xem trước PDF và video bằng Blob được tải qua API có JWT. Word và PowerPoint tải về để mở bằng ứng dụng tương ứng. Trình duyệt có thể không phát được codec của một số tệp MOV.

## API

Tất cả endpoint bắt đầu bằng `/lesson-library`, dùng Bearer JWT và response wrapper hiện có.

| Method | Path | Chức năng |
| --- | --- | --- |
| GET | `/options` | Danh sách lớp và `canManage` |
| GET | `/` | `items,total,page,size`; query: `page,size,search,subject,grade,status` |
| POST | `/` | Tạo bài giảng |
| GET | `/:id` | Chi tiết kèm assets |
| PUT | `/:id` | Thay thế thông tin và quyền của bài giảng |
| DELETE | `/:id` | Xóa bài giảng và metadata các tài nguyên |
| POST | `/:id/files` | Multipart `file`, tối đa 100 MB |
| POST | `/:id/links` | `{name,url}`; chỉ HTTP/HTTPS, không chứa credentials |
| DELETE | `/:id/assets/:assetId` | Gỡ tệp/liên kết |
| GET | `/:id/assets/:assetId/file` | Tải bytes sau khi kiểm tra lại toàn bộ quyền |

Payload tạo/cập nhật:

```json
{
  "title": "Phân số",
  "description": "Nội dung bài học",
  "subject": "Toán",
  "grade": "6",
  "topic": "Số học",
  "status": "draft",
  "classIds": [],
  "audiences": ["TEACHER", "STUDENT"]
}
```

Trạng thái: `draft`, `published`, `archived`. Tệp: PDF, DOC, DOCX, PPT, PPTX, MP4, WebM, MOV. Kiểm tra phần mở rộng và chữ ký container cơ bản; không chuyển đổi tài liệu hay quét malware.

## Triển khai

1. Build backend và chạy migration `1793404800000-CreateLessonLibrary` qua quy trình migration hiện có bằng tài khoản migration. Migration tạo hai bảng, index và đăng ký RLS nếu hệ thống đã cài branch security. Cài mới nhận policy trong migration `EnforceAdminBranchScope` tiếp theo.
2. Cấu hình `LIBRARY_UPLOAD_DIR` là thư mục riêng tư, bền vững và có quyền ghi cho backend. Mặc định `./private-uploads/library`. Không expose bằng static hosting. Sao lưu cả thư mục này và database; nếu chạy nhiều instance phải dùng storage chia sẻ.
3. Reverse proxy cần cho phép upload 100 MB multipart (ví dụ Nginx `client_max_body_size 110m`) và timeout phù hợp. Giao diện cho phép 180 giây với upload/tải tệp. Xem video hiện tải toàn bộ tệp trước khi phát.
4. Deploy backend và ba frontend cùng đợt. API frontend dùng cấu hình base URL/JWT hiện có của từng ứng dụng.
5. Smoke test bằng tài khoản quản trị/giáo viên/học sinh thật: tạo bản nháp, thêm tệp, xuất bản cho một lớp, tải tệp, gỡ quyền rồi xác minh tải bị từ chối.

Gỡ metadata thu hồi truy cập ngay; bytes riêng tư được giữ để tránh mất tệp khi transaction rollback và phục vụ khôi phục. Cần chính sách dọn tệp mồ côi sau thời hạn giữ bản sao lưu. Liên kết bên ngoài tuân theo quyền của nhà cung cấp liên kết; hệ thống chỉ kiểm soát việc hiển thị URL trong thư viện.

## Kiểm tra local

```powershell
node scripts/verify-lesson-library.cjs
npm.cmd run build
```

Script tích hợp dùng PostgreSQL/PGlite tạm với TypeORM, HTTP thật, JWT và RLS dưới DB role không có bypass. Không dùng cấu hình hoặc dữ liệu production.

Trong Teacher và Student LMS:

```powershell
npm.cmd test -- --configLoader runner src/library/LessonLibrary.test.jsx
npm.cmd run build
```

`--configLoader runner` tránh lỗi esbuild đọc thư mục cha bị hạn chế trên môi trường Windows hiện tại. Các kiểm tra local không chứng minh production đã được migration hoặc triển khai.
