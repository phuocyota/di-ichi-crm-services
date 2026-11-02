# Công cụ soạn giáo án dạng khối

## Học viên xem giáo án của lớp

Giáo viên chọn lớp được phân công, đặt trạng thái **Sẵn sàng** rồi lưu giáo án. Học viên có enrollment `isCurrent: true` trong lớp đó xem được ở **Học bài → Giáo án của lớp**, mở `/lessons/plans/:planId`. Bản nháp, bản chưa chọn lớp và bản `editorMode: elearning` không xuất hiện ở đây; e-learning giữ luồng giao bài riêng. Giáo án chia sẻ dùng nội dung đã lưu mới nhất. Lưu lại về nháp, chuyển sang lớp khác hoặc xóa giáo án sẽ ngừng quyền đọc cũ; ảnh nền tải qua API cũng kiểm tra quyền hiện tại. Nội dung đã tải trong trình duyệt không bị xóa từ xa.

API JWT/RLS: `GET /portal/class-lesson-plans` trả `{items:[{id,classId,className,title,subject,duration,updatedAt}]}`; `GET /portal/class-lesson-plans/:id` trả nội dung giáo án. Hai endpoint chỉ dành cho học viên; không cấp quyền sửa/xóa bản soạn. API `/portal/lesson-plans` vẫn riêng cho giáo viên. Renderer học viên tại `Di-Ichi-Student-LMS/src/lesson-plans` dùng bản sao các thành phần trình chiếu/game của teacher; khi thêm loại khối phải cập nhật đồng bộ. Đây là nội dung luyện tập, chưa ghi điểm.

## Soạn và học e-learning trên hệ thống

### Trình chiếu dạng slide

Nút **Trình chiếu** ở cả Soạn giáo án và Soạn e-learning mở khung trình chiếu phủ cửa sổ, hỗ trợ bật toàn màn hình bằng Fullscreen API. Giáo án: một khối/game là một slide. E-learning: một trang đã thiết kế là một slide, giữ nguyên vị trí/kích thước các đối tượng. Có Trước/Sau, số slide, phím mũi tên/PageUp/PageDown ngoài vùng tương tác, Escape/Đóng trình chiếu, bật/tạm dừng hiệu ứng. Game vẫn tương tác và giữ lượt chơi khi chuyển qua lại; video ở slide ẩn được tháo để dừng phát. Nếu trình duyệt không hỗ trợ/không cho phép fullscreen thì tiếp tục trình chiếu trong cửa sổ. Không tự lưu, xuất file hay ghi điểm từ chế độ trình chiếu; đóng lại giữ bản soạn hiện tại. Lật sai hai thẻ tự úp sau 1 giây; cặp đúng giữ mở.

Mục **Soạn e-learning** tại `/soan-elearning` mở studio nhiều trang: danh sách trang và hộp mẫu bên trái, trang soạn trực quan ở giữa, thuộc tính đối tượng/trang và giao diện bên phải. Thêm, nhân bản, sắp xếp, xóa trang có xác nhận; giữ ít nhất một trang. Kéo mẫu/chữ/ảnh/video vào trang, di chuyển bằng thanh đầu, kéo góc đổi kích thước. Hỗ trợ nền, nhân vật, hiệu ứng, xem trước với Trước/Sau và tạm dừng chuyển động. Thu phóng vừa khung/100%/75%/50%; phím mũi tên di chuyển/đổi kích thước 10 đơn vị, Shift+mũi tên 1 đơn vị.

Lưu qua API giáo án với `editorMode: "elearning"`, `pages: [{id,title}]`, `blocks[].pageId` và `blocks[].layout: {x,y,width,height}` theo tọa độ 1000×700. Tối đa 20 trang, 30 đối tượng/trang, 100 đối tượng/bài; rộng tối thiểu 160, cao tối thiểu 100. Mã trang/khối không trùng và mọi khối thuộc trang hợp lệ. URL lưu `/soan-elearning/:planId` phục hồi toàn bộ nội dung/bố cục. Các URL `/tao-hoat-dong` cũ tiếp tục mở được; bài cũ một trang được chuyển sang cấu trúc nhiều trang khi lưu trong studio.

Lưu nháp cho phép chưa chọn lớp/chưa hoàn thiện. **Giao cho lớp** yêu cầu lưu trước, lớp được phân công và nội dung từng trang hoàn thiện. Xác nhận trước giao/giao lại; snapshot riêng `elearning-course` giữ nguyên bài học sinh đang học trong khi giáo viên sửa nháp. Giao lại tăng phiên bản và đặt lại tiến độ xem trang. Thu hồi hoặc xóa bản soạn ngừng quyền mở bài và tải ảnh nền từ bài đó. Không có dữ liệu mẫu thay thế khi API lỗi.

Student: mục **Bài học** hiển thị bài được giao; `/elearning/:courseId` có nội dung và bài tập tương tác theo bố cục đã soạn, nút Trước, Lưu và sang trang tiếp, Đã xem trang cuối. API xác nhận mới cập nhật tiến độ `elearning-progress` theo tài khoản/phiên bản; mở lại tiếp tục từ trang chưa xem. Đây là tiến độ xem trang, không phải điểm đánh giá hay xác nhận hoàn thành bài tập. Câu trả lời luyện tập giữ trong phiên mở bài, chưa lưu sổ điểm. Video trang ẩn được tháo khỏi player để không tiếp tục phát.

API JWT/RLS: `GET /portal/elearning` (metadata), `POST /portal/elearning/publish/:planId` (`{revision}`), `GET /portal/elearning/:courseId`, `POST /portal/elearning/:courseId/visit` (`{version,pageId}`), `DELETE /portal/elearning/:courseId` (thu hồi). Chỉ chủ bản soạn được giao/thu hồi, chỉ học sinh đang học trong lớp nhận được bài đã giao. Snapshot portal chung loại các record soạn/bài giao/tiến độ này; generic record API không được sửa/xóa chúng. Ảnh nền riêng chỉ được tải qua API có xác thực và kiểm tra lớp còn được giao bài.

Renderer học sinh nằm trong `Di-Ichi-Student-LMS/src/elearning`, dùng cùng định dạng và thành phần trình diễn với teacher (`BlockPlayer`, trò chơi, nền/nhân vật). Khi thêm loại đối tượng cần đồng bộ renderer cả hai ứng dụng. Không dùng SCORM. Các cấu hình mới là JSON, không cần migration riêng; migration lưu nháp không lớp bên dưới vẫn phải có. Cập nhật backend trước rồi Teacher và Student. Đã kiểm thử local; chưa triển khai production hay xác minh giao diện trên trình duyệt thật trong lượt này.

## Phạm vi

Teacher có mục **Soạn giáo án** tại `/soan-giao-an`. Công cụ kết hợp nội dung giáo án với hoạt động tương tác, thao tác bằng kéo thả hoặc nút bấm trên màn hình nhỏ.

Mục **Giáo án của tôi** tại `/giao-an` là màn danh sách riêng, có số lượng tổng/bản nháp/sẵn sàng, tìm theo tên/môn/khối/lớp, lọc trạng thái và lớp (bao gồm chưa chọn lớp), sắp xếp, làm mới, tạo mới, mở soạn và xóa có xác nhận. Dữ liệu lấy từ API; lỗi xóa giữ nguyên dòng và hiển thị lỗi. Mỗi giáo án mở tại `/soan-giao-an/:planId`, tải lại URL vẫn lấy đúng bài qua API. Trong trình soạn có liên kết quay về danh sách và cảnh báo nếu còn thay đổi chưa lưu.

- Mười một loại khối: tiêu đề, nội dung văn bản, ảnh từ URL, video YouTube/URL trực tiếp, trắc nghiệm một đáp án, ghép cặp, sắp xếp thứ tự, vòng quay ngẫu nhiên, phân nhóm, mở hộp và lật thẻ tìm cặp.
- Bảy mẫu mặc định trong mục **Mẫu hoạt động**: Quiz, Match Up, Random Wheel, Lucky Wheel (Chiếc nón kỳ diệu), Group Sort, Open the Box, Matching Pairs. Bấm hoặc kéo vào trang để thêm nội dung minh họa có thể chỉnh sửa. Mẫu Quiz thêm ba câu hỏi, các mẫu khác thêm một khối. Mỗi lần chèn tạo ID mới và giữ nguyên nội dung đang soạn.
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

Nhân vật trang trí được lưu trong `appearance.mascot` (`none`, `robot`, `cat`, `astronaut`), `mascotSide` (`left`, `right`) và `mascotMotion` (`none`, `float`, `wave`). Đây là minh họa SVG có sẵn trong mã nguồn, không gọi dịch vụ ngoài. Nhân vật nằm cạnh phần mở đầu, chừa khoảng cho chữ và không nhận sự kiện chuột. Nút tạm dừng và thiết lập giảm chuyển động cũng áp dụng cho nhân vật.

Khối `wheel` có thêm trường tùy chọn `wheelTheme`: `classic` hoặc `show`. Mẫu Lucky Wheel chọn `show`, có khung sân khấu, đèn trang trí bật/tắt được và ô điểm/phần thưởng. Các giá trị nằm trong `sequence` như vòng quay thường; giáo viên có thể sửa và quay thử. Kim chỉ, góc dừng và kết quả dùng chung một lựa chọn ngẫu nhiên; không tự cộng điểm vào sổ điểm. Khi có hơn 12 ô, mặt vòng dùng số thứ tự để tránh chữ chồng lên nhau; danh sách bên cạnh luôn hiển thị đủ nội dung.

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
