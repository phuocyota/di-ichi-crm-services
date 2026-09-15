# FE Handoff — Di-Ichi CRM API

> Lớp học online: xem [LiveKit handoff cho Teacher và Student LMS](FE_LIVEKIT_HANDOFF.md) cho contract và luồng tích hợp cập nhật ngày 15/09/2026. Các ghi chú tổng quan cũ bên dưới không thay thế tài liệu LiveKit này.

> Cập nhật từ source backend ngày 13/08/2026. Swagger runtime tại `/swagger` là nguồn đối chiếu cuối cùng khi contract thay đổi.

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
| `potential-candidates.gender`                | `Nam`, `Nữ`, `Khác`                                                |
| `potential-candidates.primaryGuardian`       | `father`, `mother`, `other`                                        |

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

export const HOMEWORK_STATUS = ['assigned', 'closed', 'cancelled'] as const;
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
export type MessageDeliveryStatus = (typeof MESSAGE_DELIVERY_STATUS)[number];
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

| Route                     | Nội dung           | Fields                                                                                                                                                                                                | Search                                                             |
| ------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `/student`                | Học viên           | `code`, `branchId`, `name`, `gender?`, `birthDate?`, `birthDateEstimated?`, `phone?`, `email?`, `avatarUrl?`, `school?`, `className?`, `address?`, `status`, `enrollmentDate?`, `note?`, `deletedAt?` | `code`, `name`, `phone`, `email`, `school`, `className`, `address` |
| `/student-guardian`       | Người giám hộ      | `studentId`, `name`, `phone`, `relationship`, `isPrimary?`                                                                                                                                            | `name`, `phone`                                                    |
| `/enrollment`             | Ghi danh           | `studentId`, `classId`, `enrolledAt`, `endedAt?`, `status`, `reason?`, `isCurrent?`                                                                                                                   | —                                                                  |
| `/student-status-history` | Lịch sử trạng thái | `studentId`, `fromStatus?`, `toStatus`, `fromDate?`, `toDate?`, `reason?`, `actorId?`                                                                                                                 | —                                                                  |

Chỉ được có một enrollment hiện hành cho cùng cặp `studentId + classId`.

`POST /potential-candidates` là endpoint nghiệp vụ riêng để sale tạo nhanh hồ sơ học viên tiềm năng. Endpoint này không thuộc CRUD contract dùng chung; chi tiết tại mục 7.1.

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

### 7.1 Tạo hồ sơ học viên tiềm năng

Endpoint dành cho màn hình ứng viên tiềm năng của sale:

```http
POST /potential-candidates
Authorization: Bearer <token>
Content-Type: application/json
```

Permission yêu cầu: `student.create`.

Frontend không gửi `code`, `branchId`, `status`, `enrollmentDate` hoặc `studentId`. Backend sẽ:

- Tự sinh mã học viên dạng `HV000001`.
- Lấy cơ sở qua tài khoản đăng nhập theo quan hệ `user → staff → branch`.
- Tạo student với `status = trial`.
- Map thông tin cha, mẹ hoặc người liên hệ khác thành các bản ghi `student-guardian`.
- Không tạo enrollment và không xếp lớp CRM tại thời điểm này.
- Tạo student và toàn bộ guardian trong cùng một transaction.

#### Request type

```ts
type CandidateGender = 'Nam' | 'Nữ' | 'Khác';
type PrimaryGuardian = 'father' | 'mother' | 'other';

interface CreatePotentialCandidateRequest {
  name: string;
  gender: CandidateGender;
  birthDate?: string; // YYYY-MM-DD
  birthYear?: number; // 1900 đến năm hiện tại
  phone?: string; // SĐT học viên
  email?: string;
  school?: string;
  className?: string; // Lớp phổ thông hiện tại, không phải CRM class
  address?: string;
  fatherName?: string;
  fatherPhone?: string;
  motherName?: string;
  motherPhone?: string;
  parentInfo?: string; // Họ tên người giám hộ khác
  parentPhone?: string;
  primaryGuardian?: PrimaryGuardian;
  note?: string;
}
```

Payload mẫu:

```json
{
  "name": "Nguyễn Minh Anh",
  "gender": "Nữ",
  "birthYear": 2012,
  "school": "THCS Nguyễn Du",
  "className": "7A1",
  "address": "24 Nguyễn Văn Trỗi, TP.HCM",
  "fatherName": "Nguyễn Văn A",
  "fatherPhone": "0901234567",
  "motherName": "Trần Thị B",
  "motherPhone": "0912345678",
  "primaryGuardian": "mother",
  "note": "Ứng viên mới"
}
```

#### Validation và mapping

- `name` bắt buộc, tối đa 150 ký tự.
- `gender` bắt buộc và chỉ nhận `Nam`, `Nữ`, `Khác`.
- Có thể gửi `birthDate`, `birthYear`, cả hai hoặc không gửi.
- `birthDate` phải đúng dạng `YYYY-MM-DD` và không được ở tương lai.
- Nếu chỉ gửi `birthYear`, backend lưu ngày sinh là `YYYY-01-01` và trả `birthDateEstimated = true`.
- Nếu gửi cả hai, năm trong `birthDate` phải trùng `birthYear`.
- `school` tối đa 255 ký tự; `className` tối đa 50 ký tự.
- Tên guardian tối đa 150 ký tự; số điện thoại tối đa 30 ký tự.
- `email` phải đúng định dạng email và tối đa 255 ký tự.
- Mỗi guardian đã nhập phải có đủ cả họ tên và số điện thoại. Không được chỉ nhập một trong hai.
- Phải có ít nhất một guardian hợp lệ: cha, mẹ hoặc người liên hệ khác.
- Nếu có `primaryGuardian`, nhóm tương ứng phải có đủ tên và số điện thoại.
- Nếu không gửi `primaryGuardian`, guardian hợp lệ đầu tiên theo thứ tự cha → mẹ → người khác được chọn làm liên hệ chính.
- Các field chuỗi trống được backend chuẩn hóa thành `null` đối với dữ liệu student; FE nên chủ động bỏ field trống trước khi gửi.
- Request có field ngoài contract sẽ trả `400` do backend bật `forbidNonWhitelisted`.

Gợi ý validation trên form:

```ts
const hasCompleteGuardian = (name?: string, phone?: string) =>
  Boolean(name?.trim()) && Boolean(phone?.trim());

const hasAnyGuardian =
  hasCompleteGuardian(values.fatherName, values.fatherPhone) ||
  hasCompleteGuardian(values.motherName, values.motherPhone) ||
  hasCompleteGuardian(values.parentInfo, values.parentPhone);
```

#### Response `201`

Response vẫn tuân theo envelope chung. Ví dụ dưới đây lược bớt các field audit `createdAt`, `updatedAt`, `createdBy`, `updatedBy`:

```json
{
  "success": true,
  "message": "Thành công",
  "data": {
    "id": "72b4fc63-2738-4445-8c8e-d93fa7256ab8",
    "code": "HV000012",
    "branchId": "2233abe3-1961-4af5-a482-542f1227d844",
    "name": "Nguyễn Minh Anh",
    "gender": "Nữ",
    "birthDate": "2012-01-01",
    "birthDateEstimated": true,
    "phone": null,
    "email": null,
    "school": "THCS Nguyễn Du",
    "className": "7A1",
    "address": "24 Nguyễn Văn Trỗi, TP.HCM",
    "status": "trial",
    "enrollmentDate": null,
    "note": "Ứng viên mới",
    "guardians": [
      {
        "id": "eb884251-3bee-4c93-a812-6f354ea07475",
        "studentId": "72b4fc63-2738-4445-8c8e-d93fa7256ab8",
        "name": "Nguyễn Văn A",
        "phone": "0901234567",
        "relationship": "father",
        "isPrimary": false
      },
      {
        "id": "046cc5f2-2ec4-4433-879b-ae95e042750d",
        "studentId": "72b4fc63-2738-4445-8c8e-d93fa7256ab8",
        "name": "Trần Thị B",
        "phone": "0912345678",
        "relationship": "mother",
        "isPrimary": true
      }
    ]
  }
}
```

`birthDateEstimated = true` nghĩa là backend chỉ nhận năm sinh và đã dùng ngày `01/01` mặc định. FE nên hiển thị năm sinh hoặc nhãn “Ngày sinh tạm tính”, không trình bày `01/01` như ngày sinh đã được xác minh.

#### Các lỗi FE cần xử lý

| Status | Trường hợp                                                                        | Cách xử lý gợi ý                                              |
| ------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `400`  | Thiếu/sai field, ngày sinh tương lai, năm không khớp, guardian thiếu tên hoặc SĐT | Hiển thị lỗi cạnh field và giữ nguyên dữ liệu form            |
| `401`  | Token thiếu, sai hoặc hết hạn                                                     | Chuyển về luồng đăng nhập                                     |
| `403`  | User không có `student.create`                                                    | Ẩn thao tác tạo hoặc hiển thị thông báo không đủ quyền        |
| `409`  | Không sinh được mã duy nhất sau 3 lần retry                                       | Cho phép thử lại; không tự coi request trước đã thành công    |
| `422`  | Tài khoản chưa liên kết staff/branch                                              | Yêu cầu quản trị viên cấu hình nhân sự và cơ sở cho tài khoản |

Sau khi tạo thành công, FE có thể chuyển đến chi tiết student theo `response.data.id` hoặc refetch danh sách `/student?status=trial`. Không gọi `/enrollment` cho đến khi người dùng thực hiện thao tác xếp lớp riêng.

### 7.2 Tạo học viên trực tiếp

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

### 7.3 Lấy danh sách học viên

```http
GET /student?page=1&size=20&search=nguyen&branchId=2233abe3-1961-4af5-a482-542f1227d844
Authorization: Bearer <token>
```

### 7.4 Patch một field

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

### 7.5 Tạo payment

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
