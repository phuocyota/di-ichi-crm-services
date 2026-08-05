# FE Handoff — Di-Ichi CRM API

> Cập nhật từ source backend ngày 05/08/2026. Swagger runtime tại `/swagger` là nguồn đối chiếu cuối cùng khi contract thay đổi.

## 1. Tổng quan

- Backend: NestJS + TypeORM + PostgreSQL.
- API hiện không có global prefix; route bắt đầu trực tiếp từ tên resource, ví dụ `/student`.
- Swagger: `/swagger`.
- Tất cả CRUD resource dùng JWT, trừ `GET /` đang là public health check.
- Backend hiện chưa bật CORS. Khi FE chạy khác origin, cần dùng dev proxy/reverse proxy hoặc thống nhất bật CORS phía BE.
- API đăng nhập/phát hành JWT chưa nằm trong bộ CRUD này. FE cần nhận access token từ luồng auth riêng trước khi gọi API.

## 2. Authentication và permission

Gửi access token trong mọi request được bảo vệ:

```http
Authorization: Bearer <access_token>
```

JWT payload tối thiểu:

```ts
interface JwtPayload {
  userId: string;
  userType: 'ADMIN' | 'TEACHER' | 'STUDENT' | 'KINH_DOANH';
  deviceId?: string;
  iat?: number;
  exp?: number;
}
```

Mỗi endpoint kiểm tra permission theo mẫu:

```text
{resource}.read
{resource}.create
{resource}.update
{resource}.delete
```

Ví dụ: `student.read`, `student.create`. JWT có `userType = ADMIN` được bypass permission như super-admin. Các tài khoản còn lại lấy quyền qua `USER_ROLE` và `ROLE_PERMISSION`.

FE cần xử lý:

- `401`: thiếu, sai hoặc hết hạn token.
- `403`: đã đăng nhập nhưng không có permission.
- Không nên chỉ ẩn nút theo role cố định; nên dựa trên danh sách permission mà luồng auth trả về khi API auth được bổ sung.

## 3. Chuẩn response

### 3.1 Thành công

Mọi kết quả được bọc bởi interceptor:

```json
{
  "success": true,
  "message": "Thành công",
  "data": {}
}
```

Danh sách phân trang:

```json
{
  "success": true,
  "message": "Thành công",
  "data": {
    "page": 1,
    "size": 10,
    "total": 42,
    "data": []
  }
}
```

Lưu ý có hai cấp `data`: `response.data` là payload chung, còn `response.data.data` là mảng bản ghi.

### 3.2 Lỗi

```json
{
  "statusCode": 400,
  "message": "Dữ liệu không hợp lệ",
  "error": "Bad Request",
  "timestamp": "2026-08-04T08:00:00.000Z",
  "path": "/student",
  "method": "POST"
}
```

`message` có thể là chuỗi hoặc mảng chuỗi khi lỗi đến từ `class-validator`.

| Status | Ý nghĩa                                                 |
| ------ | ------------------------------------------------------- |
| `400`  | DTO, UUID, enum, ngày giờ hoặc query không hợp lệ       |
| `401`  | Chưa xác thực/token không hợp lệ                        |
| `403`  | Không có permission                                     |
| `404`  | Không tìm thấy bản ghi                                  |
| `409`  | Trùng unique, foreign key không tồn tại hoặc trùng lịch |
| `500`  | Lỗi hệ thống                                            |

## 4. CRUD contract dùng chung

Với mỗi route `{resource}`:

| Method   | URL               | Permission          | Kết quả                           |
| -------- | ----------------- | ------------------- | --------------------------------- |
| `POST`   | `/{resource}`     | `{resource}.create` | Tạo mới                           |
| `GET`    | `/{resource}`     | `{resource}.read`   | Danh sách phân trang              |
| `GET`    | `/{resource}/:id` | `{resource}.read`   | Chi tiết theo UUID                |
| `PATCH`  | `/{resource}/:id` | `{resource}.update` | Cập nhật một phần                 |
| `DELETE` | `/{resource}/:id` | `{resource}.delete` | Xóa vật lý và trả bản ghi vừa xóa |

### 4.1 Pagination, search và filter

```http
GET /student?page=1&size=20&search=an&branchId=<uuid>&status=active
```

- `page`: mặc định `1`, tối thiểu `1`.
- `size`: mặc định `10`, từ `1` đến `100`.
- `search`: tìm không phân biệt hoa thường trên các field được ghi tại catalog bên dưới.
- Có thể filter chính xác bằng tên field camelCase, ví dụ `studentId`, `branchId`, `status`.
- Filter boolean truyền `true` hoặc `false`.
- Filter số truyền dạng query number.
- Field `text`, `jsonb` và field bí mật không được dùng làm exact filter.
- Query lạ ngoài DTO trả `400` vì backend bật whitelist nghiêm ngặt.

### 4.2 Field dùng chung trong response

Mọi entity kế thừa các field:

```ts
interface BaseResponse {
  id: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string | null;
  updatedBy?: string | null;
}
```

- `id` là UUID.
- `date` dùng `YYYY-MM-DD`.
- `timestamptz` dùng ISO-8601 và FE nên hiển thị theo timezone người dùng.
- Relation hiện trả foreign-key ID; API CRUD không tự load object quan hệ lồng nhau.
- Cột PostgreSQL `bigint` có thể được driver trả về dưới dạng numeric string. FE nên normalize các field tiền bằng utility chung thay vì giả định luôn là JavaScript `number`.

## 5. Enum đang được validate

Các field dưới đây là contract enum chính thức của backend. Giá trị có phân biệt chữ hoa/chữ thường; FE nên khai báo tập hằng dùng chung thay vì hard-code ở từng màn hình.

| Field/resource                               | Giá trị                                                            |
| -------------------------------------------- | ------------------------------------------------------------------ |
| `class-staff.role`                           | `teacher`, `assistant`                                             |
| `schedule.status`                            | `active`, `upcoming`, `checked`, `conflict`, `cancelled`, `makeup` |
| `homework.status`                            | `assigned`, `closed`, `cancelled`                                  |
| `homework-submission.status`                 | `submitted`, `missing`, `late`                                     |
| `document.type`                              | `docx`, `pdf`, `pptx`, `xlsx`, `other`                             |
| `finance-transaction.status`                 | `paid`, `partial`, `debt`, `overdue`, `cancelled`                  |
| `payment.method`                             | `qr`, `cash`, `transfer`, `card`                                   |
| `payment.status`                             | `pending`, `successful`, `cancelled`, `reversed`                   |
| `receipt.status`                             | `active`, `cancelled`                                              |
| `debt-schedule.status`                       | `pending`, `paid`, `overdue`, `cancelled`                          |
| `promotion/voucher/scholarship.discountType` | `fixed`, `percentage`                                              |
| `qr-payment.status`                          | `pending`, `paid`, `expired`, `cancelled`                          |
| `user-account.status`                        | `ACTIVE`, `INACTIVE`                                               |
| `message-job.status`                         | `queued`, `processing`, `completed`, `failed`                      |
| `message-recipient.deliveryStatus`           | `queued`, `sent`, `delivered`, `failed`                            |

Gợi ý khai báo phía FE:

```ts
export const SCHEDULE_STATUS = [
  'active',
  'upcoming',
  'checked',
  'conflict',
  'cancelled',
  'makeup',
] as const;
export type ScheduleStatus = (typeof SCHEDULE_STATUS)[number];

export const HOMEWORK_STATUS = [
  'assigned',
  'closed',
  'cancelled',
] as const;
export type HomeworkStatus = (typeof HOMEWORK_STATUS)[number];

export const HOMEWORK_SUBMISSION_STATUS = [
  'submitted',
  'missing',
  'late',
] as const;
export type HomeworkSubmissionStatus =
  (typeof HOMEWORK_SUBMISSION_STATUS)[number];

export const FINANCE_TRANSACTION_STATUS = [
  'paid',
  'partial',
  'debt',
  'overdue',
  'cancelled',
] as const;
export type FinanceTransactionStatus =
  (typeof FINANCE_TRANSACTION_STATUS)[number];

export const PAYMENT_STATUS = [
  'pending',
  'successful',
  'cancelled',
  'reversed',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUS)[number];

export const RECEIPT_STATUS = ['active', 'cancelled'] as const;
export type ReceiptStatus = (typeof RECEIPT_STATUS)[number];

export const DEBT_SCHEDULE_STATUS = [
  'pending',
  'paid',
  'overdue',
  'cancelled',
] as const;
export type DebtScheduleStatus = (typeof DEBT_SCHEDULE_STATUS)[number];

export const QR_PAYMENT_STATUS = [
  'pending',
  'paid',
  'expired',
  'cancelled',
] as const;
export type QrPaymentStatus = (typeof QR_PAYMENT_STATUS)[number];

export const USER_STATUS = ['ACTIVE', 'INACTIVE'] as const;
export type UserStatus = (typeof USER_STATUS)[number];

export const MESSAGE_JOB_STATUS = [
  'queued',
  'processing',
  'completed',
  'failed',
] as const;
export type MessageJobStatus = (typeof MESSAGE_JOB_STATUS)[number];

export const MESSAGE_DELIVERY_STATUS = [
  'queued',
  'sent',
  'delivered',
  'failed',
] as const;
export type MessageDeliveryStatus =
  (typeof MESSAGE_DELIVERY_STATUS)[number];
```

Các status khác vẫn là string theo ERD draft; FE chưa nên tự hard-code thêm state machine nếu chưa có xác nhận nghiệp vụ.

## 6. Catalog resource

Quy ước: field có `?` là optional. Mọi request/response dùng camelCase.

### 6.1 Danh mục và tổ chức

| Route         | Nội dung   | Fields                                                         | Search                    |
| ------------- | ---------- | -------------------------------------------------------------- | ------------------------- |
| `/branch`     | Cơ sở      | `code`, `name`, `address?`, `status`                           | `code`, `name`, `address` |
| `/room`       | Phòng học  | `branchId`, `code`, `name`, `capacity`, `equipment?`, `status` | `code`, `name`            |
| `/course`     | Khóa học   | `code`, `name`, `level?`, `defaultTuitionFee`, `status`        | `code`, `name`            |
| `/department` | Bộ phận    | `code`, `name`, `status`                                       | `code`, `name`            |
| `/position`   | Chức vụ    | `code`, `name`, `status`                                       | `code`, `name`            |
| `/specialty`  | Chuyên môn | `code`, `name`, `status`                                       | `code`, `name`            |

### 6.2 Nhân sự

| Route                | Nội dung          | Fields                                                                                                                                                                                                                                                            | Search                           |
| -------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `/staff`             | Nhân sự           | `code`, `branchId`, `departmentId?`, `positionId?`, `specialtyId?`, `name`, `type`, `phone?`, `email?`, `status`, `startDate?`, `birthDate?`, `gender?`, `citizenId?`, `address?`, `major?`, `degree?`, `experienceYears?`, `languages?`, `skills?`, `deletedAt?` | `code`, `name`, `phone`, `email` |
| `/staff-certificate` | Chứng chỉ nhân sự | `staffId`, `title`, `issuer?`, `issuedAt?`, `expiresAt?`, `noExpiration?`, `fileId?`, `note?`                                                                                                                                                                     | `title`                          |

### 6.3 Học viên và ghi danh

| Route                     | Nội dung           | Fields                                                                                                                                    | Search                           |
| ------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `/student`                | Học viên           | `code`, `branchId`, `name`, `gender?`, `birthDate?`, `phone?`, `email?`, `avatarUrl?`, `status`, `enrollmentDate?`, `note?`, `deletedAt?` | `code`, `name`, `phone`, `email` |
| `/student-guardian`       | Người giám hộ      | `studentId`, `name`, `phone`, `relationship`, `isPrimary?`                                                                                | `name`, `phone`                  |
| `/enrollment`             | Ghi danh           | `studentId`, `classId`, `enrolledAt`, `endedAt?`, `status`, `reason?`, `isCurrent?`                                                       | —                                |
| `/student-status-history` | Lịch sử trạng thái | `studentId`, `fromStatus?`, `toStatus`, `fromDate?`, `toDate?`, `reason?`, `actorId?`                                                     | —                                |

Chỉ được có một enrollment hiện hành cho cùng cặp `studentId + classId`.

### 6.4 Lớp và lịch học

| Route                    | Nội dung            | Fields                                                                                                                                          | Search         |
| ------------------------ | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| `/class`                 | Lớp học             | `code`, `courseId`, `name`, `maxSize`, `startDate`, `endDate`, `status`, `note?`, `deletedAt?`                                                  | `code`, `name` |
| `/class-room`            | Phòng học của lớp   | `classId`, `roomId`                                                                                                                             | —              |
| `/class-staff`           | Giáo viên/trợ giảng | `classId`, `staffId`, `role`                                                                                                                    | —              |
| `/class-weekly-schedule` | Lịch học hàng tuần  | `classId`, `weekday`, `startTime`, `endTime`                                                                                                    | —              |
| `/schedule`              | Buổi học thực tế    | `classId`, `teacherId`, `roomId?`, `branchId`, `startAt`, `endAt`, `status`, `lessonNote?`, `teacherNote?`, `parentScheduleId?`, `cancelledAt?` | —              |

Backend trả `409` nếu schedule chồng thời gian theo giáo viên hoặc phòng. `startAt` phải nhỏ hơn `endAt`.

### 6.5 Điểm danh và học tập

| Route                  | Nội dung             | Fields                                                                                                                     | Search  |
| ---------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------- |
| `/attendance-record`   | Ghi nhận có mặt      | `scheduleId`, `studentId`, `checkedInAt`                                                                                   | —       |
| `/homework`            | Bài tập              | `classId`, `scheduleId?`, `title`, `deadline`, `status`, `note?`                                                           | `title` |
| `/homework-submission` | Bài nộp              | `homeworkId`, `studentId`, `status`, `submittedAt?`, `score?`, `maxScore?`, `note?`, `markedBy?`                           | —       |
| `/score`               | Điểm số              | `studentId`, `classId`, `scheduleId?`, `teacherId`, `title`, `subject`, `scoreDate`, `score`, `maxScore`, `rank?`, `note?` | `title` |
| `/student-certificate` | Chứng chỉ học viên   | `studentId`, `courseId`, `title`, `issuedAt?`, `expectedAt?`, `status`, `issuer?`, `score?`, `fileId?`, `note?`            | `title` |
| `/document`            | Tài liệu             | `fileId`, `title`, `type`, `ownerId`                                                                                       | `title` |
| `/class-document`      | Gán tài liệu vào lớp | `classId`, `documentId`                                                                                                    | —       |

Unique nghiệp vụ:

- Một `attendance-record` cho mỗi cặp `scheduleId + studentId`; có record nghĩa
  là học viên đã được ghi nhận có mặt tại `checkedInAt`.
- Một `homework-submission` cho mỗi cặp `homeworkId + studentId`.
- `score` không được lớn hơn `maxScore`.

### 6.6 Tài chính

| Route                      | Nội dung       | Writable fields                                                                                                         | Search         |
| -------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------- |
| `/finance-transaction`     | Khoản phải thu | `code`, `studentId`, `classId`, `branchId`, `tuitionFee`, `status`, `dueDate`, `collectorId?`, `note?`                  | `code`         |
| `/payment`                 | Thanh toán     | `transactionId`, `amount`, `method`, `paidAt`, `externalReference?`, `status`, `collectorId?`, `note?`                  | —              |
| `/receipt`                 | Phiếu thu      | `code`, `paymentId`, `transactionId`, `status`, `issuedAt`, `issuedBy`, `cancelledAt?`, `cancelledBy?`, `cancelReason?` | `code`         |
| `/refund`                  | Hoàn tiền      | `transactionId`, `paymentId?`, `amount`, `method`, `reason`, `status`                                                   | —              |
| `/debt-schedule`           | Lịch công nợ   | `transactionId`, `amount`, `dueDate`, `status`, `note?`                                                                 | —              |
| `/promotion`               | Khuyến mãi     | `code`, `name`, `discountType`, `discountValue`, `validFrom`, `validTo`, `status`                                       | `code`, `name` |
| `/voucher`                 | Voucher        | `code`, `discountType`, `discountValue`, `validFrom`, `validTo`, `usageLimit`, `status`                                 | `code`         |
| `/scholarship`             | Học bổng       | `code`, `name`, `discountType`, `discountValue`, `validFrom`, `validTo`, `status`                                       | `code`, `name` |
| `/transaction-promotion`   | Áp khuyến mãi  | `transactionId`, `promotionId`, `appliedAmount`                                                                         | —              |
| `/transaction-voucher`     | Áp voucher     | `transactionId`, `voucherId`, `appliedAmount`                                                                           | —              |
| `/transaction-scholarship` | Áp học bổng    | `transactionId`, `scholarshipId`, `appliedAmount`                                                                       | —              |
| `/manual-discount`         | Giảm thủ công  | `transactionId`, `amount`, `reason`, `approvedBy`                                                                       | —              |
| `/qr-payment`              | Yêu cầu QR     | `transactionId`, `amount`, `qrContent`, `status`, `expiresAt`, `externalReference?`                                     | —              |

Các field sau của `finance-transaction` là read-only, FE không gửi trong POST/PATCH:

```text
promotionAmount
voucherAmount
discountAmount
scholarshipAmount
payableAmount
paidAmount
refundedAmount
debtAmount
```

Backend tự tính lại các field trên khi payment, refund, promotion, voucher, scholarship hoặc manual discount thay đổi. Refund chỉ được tính vào `refundedAmount` khi status là `successful` hoặc `completed`.

Khi `receipt.status = cancelled`, `cancelReason` là bắt buộc. Với `discountType = percentage`, `discountValue` không được lớn hơn `100`.

### 6.7 Tài khoản và phân quyền

| Route              | Nội dung       | Writable fields                                                                 | Search         |
| ------------------ | -------------- | ------------------------------------------------------------------------------- | -------------- |
| `/user-account`    | Tài khoản      | `staffId?`, `email`, `password`, `status`, `lastLoginAt?`, `lockedAt?`          | `email`        |
| `/auth-session`    | Phiên auth     | `userId`, `refreshToken`, `expiresAt`, `revokedAt?`, `ipAddress?`, `userAgent?` | —              |
| `/role`            | Vai trò        | `code`, `name`                                                                  | `code`, `name` |
| `/permission`      | Permission     | `code`, `name`                                                                  | `code`, `name` |
| `/user-role`       | Gán role       | `userId`, `roleId`                                                              | —              |
| `/role-permission` | Gán permission | `roleId`, `permissionId`                                                        | —              |

- Không gửi `passwordHash` hoặc `refreshTokenHash`; backend từ chối các field này.
- `password` tối thiểu 8 ký tự.
- Hash không xuất hiện trong response hoặc log.
- `user-role` và `role-permission` hiện có UUID `id` riêng và unique theo cặp khóa ngoại.

### 6.8 Notification, file, job và audit

| Route                | Nội dung      | Fields                                                                                            | Search     |
| -------------------- | ------------- | ------------------------------------------------------------------------------------------------- | ---------- |
| `/notification`      | Thông báo     | `userId`, `type`, `title`, `content`, `targetPath?`, `readAt?`                                    | `title`    |
| `/message-job`       | Job gửi tin   | `audience`, `title`, `content`, `status`, `recipientCount?`                                       | `title`    |
| `/message-channel`   | Kênh gửi      | `messageJobId`, `channel`, `status`                                                               | —          |
| `/message-recipient` | Người nhận    | `messageJobId`, `recipientType`, `recipientId`, `deliveryStatus`, `deliveredAt?`, `errorMessage?` | —          |
| `/file-object`       | Metadata file | `fileName`, `mimeType`, `sizeBytes`, `storageKey`, `uploadedBy`                                   | `fileName` |
| `/audit-log`         | Audit         | `actorUserId?`, `entityType`, `entityId`, `action`, `beforeData?`, `afterData?`, `note?`          | —          |

`FILE_OBJECT` hiện chỉ quản lý metadata. API upload binary/object storage, gửi email/SMS và worker xử lý async chưa được triển khai.

## 7. Ví dụ tích hợp

### 7.1 Tạo học viên

```http
POST /student
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "code": "HV-0001",
  "branchId": "2233abe3-1961-4af5-a482-542f1227d844",
  "name": "Nguyễn Văn An",
  "phone": "0901234567",
  "status": "active"
}
```

### 7.2 Lấy danh sách học viên

```http
GET /student?page=1&size=20&search=nguyen&branchId=2233abe3-1961-4af5-a482-542f1227d844
Authorization: Bearer <token>
```

### 7.3 Patch một field

```http
PATCH /student/72b4fc63-2738-4445-8c8e-d93fa7256ab8
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "status": "inactive"
}
```

### 7.4 Tạo payment

```json
{
  "transactionId": "5c3762f4-505f-44f8-a06e-632235385713",
  "amount": 1500000,
  "method": "transfer",
  "paidAt": "2026-08-04",
  "status": "successful"
}
```

Sau request, FE refetch `/finance-transaction/:id` để lấy số tiền tổng hợp mới nhất.

## 8. Lưu ý xóa dữ liệu

`DELETE` là hard delete và các foreign key dùng `ON DELETE CASCADE`. Xóa entity cha có thể xóa nhiều dữ liệu con, ví dụ xóa student có thể xóa enrollment, điểm danh, bài nộp, điểm và giao dịch liên quan.

FE nên:

- Hiển thị confirm dialog nêu rõ đây là xóa vĩnh viễn.
- Không optimistic delete với dữ liệu tài chính.
- Refetch các danh sách liên quan sau khi xóa.
- Chỉ hiện hành động DELETE khi người dùng có permission tương ứng.

## 9. Các điểm FE cần phối hợp thêm với BE

1. API login, refresh token, logout và endpoint trả permission của user.
2. Cấu hình CORS hoặc reverse proxy cho từng môi trường.
3. Base URL dev/staging/production.
4. Quy trình upload/download file thật cho `FILE_OBJECT`.
5. Danh sách status nghiệp vụ còn đang để dạng string tự do.
6. Contract cho các tác vụ gửi tin, QR payment và async worker.
7. Có cần bổ sung endpoint lookup gọn cho dropdown thay vì gọi CRUD list đầy đủ hay không.
