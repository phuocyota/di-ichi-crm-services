# Công cụ soạn giáo án dạng khối

## Phạm vi

Teacher có mục **Soạn giáo án** tại `/soan-giao-an`. Công cụ kết hợp nội dung giáo án với hoạt động tương tác, thao tác bằng kéo thả hoặc nút bấm trên màn hình nhỏ.

Mục **Giáo án của tôi** tại `/giao-an` là màn danh sách riêng, có số lượng tổng/bản nháp/sẵn sàng, tìm theo tên/môn/khối/lớp, lọc trạng thái và lớp (bao gồm chưa chọn lớp), sắp xếp, làm mới, tạo mới, mở soạn và xóa có xác nhận. Dữ liệu lấy từ API; lỗi xóa giữ nguyên dòng và hiển thị lỗi. Mỗi giáo án mở tại `/soan-giao-an/:planId`, tải lại URL vẫn lấy đúng bài qua API. Trong trình soạn có liên kết quay về danh sách và cảnh báo nếu còn thay đổi chưa lưu.

- Mười một loại khối: tiêu đề, nội dung văn bản, ảnh từ URL, video YouTube/URL trực tiếp, trắc nghiệm một đáp án, ghép cặp, sắp xếp thứ tự, vòng quay ngẫu nhiên, phân nhóm, mở hộp và lật thẻ tìm cặp.
- Sáu mẫu mặc định trong mục **Mẫu hoạt động**: Quiz, Match Up, Random Wheel, Group Sort, Open the Box, Matching Pairs. Bấm hoặc kéo vào trang để thêm nội dung minh họa có thể chỉnh sửa. Mẫu Quiz thêm ba câu hỏi, các mẫu khác thêm một khối. Mỗi lần chèn tạo ID mới và giữ nguyên nội dung đang soạn.
- Kéo từ hộp công cụ vào trang, kéo đổi thứ tự, di chuyển bằng nút lên/xuống, sao chép và xóa khối.
- Khung tiết học 45 phút chứa các chỗ trống để giáo viên điền; không tạo nội dung bằng AI.
- Chơi thử chấm kết quả ngay trên trình duyệt. Ghép cặp có cả kéo thả và chọn bằng nút; sắp xếp có nút lên/xuống.
- Trình chiếu trong ứng dụng và in/lưu PDF qua hộp thoại in của trình duyệt. Video và hoạt động tương tác trở thành nội dung tĩnh khi in.
- Lưu/mở lại, nhân bản, xóa giáo án riêng; cảnh báo khi rời trang còn thay đổi chưa lưu.
- Phần **Giao diện bài học**: năm nền có sẵn và ảnh riêng (URL hoặc tải từ máy), điều chỉnh độ rõ nền, hiệu ứng hiện dần/trượt lên/phóng nhẹ cho khối, chuyển động trang trí tùy chọn. Chơi thử/trình chiếu có nút tạm dừng hiệu ứng. CSS tôn trọng `prefers-reduced-motion`; bản in/PDF không áp dụng nền và hiệu ứng.

Giáo án ở trạng thái `ready` vẫn là nội dung riêng của giáo viên. Chưa có bước xuất bản/giao bài cho học sinh hoặc ghi điểm vào sổ điểm. Ảnh và video dùng URL ngoài; việc truy cập phụ thuộc nhà cung cấp. Liên kết mở thư viện bài giảng ở tab riêng để tham khảo, không tự sao chép tệp thư viện vào giáo án.

## API và lưu trữ

Các endpoint dưới `/portal/lesson-plans`, dùng Bearer JWT và response wrapper hiện có:

| Method | Path | Kết quả |
| --- | --- | --- |
| GET | `/` | `classes`, metadata `items` của giáo viên: `id,classId,title,status,subject,grade,duration,blockCount,updatedAt` |
| GET | `/:id` | Giáo án đủ nội dung |
| POST | `/` | Tạo mới với `revision: 0` |
| PUT | `/:id` | Cập nhật với revision hiện tại |
| DELETE | `/:id` | Xóa giáo án riêng |

Payload chứa `classId,title,subject,grade,duration,teachingDate,status,blocks,revision`. Mỗi khối có `id,type,title,body,minutes,url,options,answer,pairs,sequence`. `pairs` gồm `{left,right}`; thứ tự đúng của hoạt động sắp xếp chính là thứ tự mảng `sequence`. Xem DTO để biết giới hạn cụ thể.

`appearance` là tùy chọn, gồm:

```json
{
  "background": "mint",
  "backgroundImage": "",
  "backgroundFileId": null,
  "opacity": 100,
  "animation": "slide",
  "decorations": true
}
```

`background`: `paper`, `sky`, `mint`, `peach`, `night`, `image`. `animation`: `none`, `fade`, `slide`, `zoom`. `opacity`: 0–100. `backgroundImage` chỉ nhận HTTP/HTTPS không chứa credentials. `backgroundFileId` là ảnh của chính giáo viên tải qua `/portal/files` (PNG/JPEG/WebP/GIF, tối đa 10 MB); API kiểm tra chủ sở hữu, MIME và chữ ký tệp trước khi lưu. Không nhận đồng thời URL và file ID. Frontend tải ảnh riêng qua JWT và Blob URL, không public thư mục uploads. GIF/ảnh động bên ngoài vẫn chịu hành vi phát của trình duyệt; nút tạm dừng điều khiển hiệu ứng CSS của công cụ.

Cấu hình giao diện được lưu trong JSON giáo án, không cần migration mới. Giáo án cũ được trả về nền sáng, không hiệu ứng; client cũ bỏ trường `appearance` khi cập nhật sẽ giữ cấu hình đã có. Cần cập nhật backend trước frontend vì validation whitelist của bản cũ chưa nhận trường này. Sao lưu `PORTAL_UPLOAD_DIR` cùng DB để giữ ảnh tải lên.

Các hoạt động mới dùng cùng cấu trúc JSON hiện có, không cần migration riêng:

| type | Nội dung | Điều kiện sẵn sàng |
| --- | --- | --- |
| `wheel` | `sequence` là các lựa chọn; tối đa 20 | Ít nhất hai lựa chọn có nội dung |
| `group-sort` | `pairs.left` là thẻ, `pairs.right` là nhóm đúng | Ít nhất hai thẻ và hai nhóm khác nhau |
| `open-box` | `pairs.left` là câu hỏi, `pairs.right` là đáp án ẩn | Ít nhất hai câu hỏi có đáp án |
| `memory` | Mỗi phần tử `pairs` là một cặp thẻ tương ứng | Ít nhất hai cặp hoàn chỉnh |

Vòng quay có nút loại lựa chọn vừa quay và khôi phục tất cả. Phân nhóm hỗ trợ kéo thả hoặc bấm chọn thẻ rồi chọn nhóm, chấm theo dữ liệu giáo viên nhập. Mở hộp chỉ hiện đáp án sau khi bấm riêng. Lật thẻ trộn vị trí mỗi lượt chơi, đếm cặp đúng và số lượt; cặp chưa khớp được úp lại bằng nút. Kết quả chơi thử chỉ tồn tại trong phiên trình duyệt, không ghi sổ điểm.

Cập nhật backend whitelist/validation trước khi dùng frontend có các mẫu mới. Các giáo án cũ giữ nguyên cấu trúc và mở lại được. Nội dung mẫu ở frontend là tài nguyên soạn bài được yêu cầu, không phải dữ liệu lớp/học sinh giả lập.

Lưu bằng `portal_record`, `kind=teacher-plan`, `owner_id=userId`, `content.plan=payload`, `published=false`. Snapshot chung loại trừ `teacher-plan` để không lộ giáo án riêng và đáp án cho đồng nghiệp/học sinh. Các API chỉnh sửa/xóa record chung không chấp nhận loại record này.

Giáo viên có thể lưu bản nháp chưa chọn lớp, kể cả khi chưa được phân công lớp nào. API nhận `classId: null`, chuỗi rỗng hoặc bỏ trường này khi lưu nháp. Nếu đã chọn lớp thì lớp đó phải đang được phân công. Bản nháp không có tên được lưu với tên “Giáo án chưa đặt tên”. Danh sách và chi tiết trả lại các bản nháp riêng chưa chọn lớp để mở lại, sửa, nhân bản và xóa. Giáo viên khác không đọc/sửa/xóa được. Cập nhật khóa bản ghi trong transaction và trả HTTP 409 nếu revision cũ để tránh ghi đè thay đổi ở tab khác.

`draft` cho phép nội dung khối chưa hoàn chỉnh và tổng thời lượng còn vượt kế hoạch. `ready` yêu cầu tên giáo án, lớp được phân công, khối hợp lệ, đủ lựa chọn/cặp/bước và tổng số phút không vượt thời lượng giáo án. URL chỉ HTTP/HTTPS, không chứa credentials; không nhận HTML tùy ý.

## Migration cho lưu nháp không có lớp

Chạy `npm.cmd run migration:run` bằng tài khoản migration trước khi dùng backend mới. Migration `1793577600000-AllowUnassignedLessonDraft` cho phép `portal_record.class_id` rỗng, kèm CHECK constraint chỉ chấp nhận trường hợp này cho `teacher-plan` có chủ sở hữu và trạng thái `draft`. Các record bài giảng, điểm danh, bài tập và trạng thái sẵn sàng vẫn cần lớp; quyền chi nhánh/RLS giữ nguyên.

Deploy backend cùng thay đổi frontend. Không tạo lớp giả hoặc tự gán giáo viên vào lớp để lưu nháp. Kiểm tra local không đồng nghĩa migration đã chạy trên production.

## Kiểm tra

Backend:

```powershell
npm.cmd run test:lesson-planner
npm.cmd test -- --runInBand portal.service.spec.ts
npm.cmd run build
```

Script dùng PostgreSQL/PGlite tạm, TypeORM, JWT, Nest HTTP và RLS dưới role không bypass, kiểm tra chủ sở hữu, lớp/chi nhánh, validation khối, thứ tự lưu, revision và việc loại nội dung riêng khỏi snapshot. Không kết nối database production.

Teacher:

```powershell
npm.cmd test -- --configLoader runner src/lesson-planner/LessonPlanner.test.jsx
npm.cmd run build
```

Kiểm tra render, kéo/thả khối, lưu/mở lại qua API giả lập, lỗi lưu, cảnh báo rời trang, trắc nghiệm, ghép cặp và sắp xếp. Cần smoke test trình duyệt trên môi trường triển khai cho kéo thả thực tế, codec/video ngoài, chế độ in/PDF và thiết bị cảm ứng. Build/test local không xác nhận production đã được cập nhật.
