# ERD triển khai — Di-Ichi CRM

> Trạng thái: đã triển khai bằng NestJS, TypeORM và PostgreSQL.
>
> Nguồn sự thật kỹ thuật: `src/crm/crm.resources.ts`, các entity trong
> `src/modules/*/*.entity.ts` và migration trong `src/database/migrations`.
>
> Cập nhật inventory source ngày 04/11/2026: **58 bảng có ORM entity** và
> **3 bảng infrastructure** được khai báo trong migrations/helper, chưa xác minh
> database thực tế. Các entity kế thừa `id` (UUID, PK), `created_at`, `updated_at`,
> `created_by`, `updated_by` và `scope_branch_id`; bảng infrastructure không
> kế thừa BaseEntity. Dictionary hiện tại và giới hạn xác minh nằm tại
> [Database Schema](docs/system/DATABASE_SCHEMA.md). Các sơ đồ bên dưới là
> tài liệu ERD chuyên đề trước đây, không thay thế inventory đầy đủ hiện tại.

## 1. ERD lõi: học viên, nhân sự, lớp và lịch học

```mermaid
erDiagram
    BRANCH {
        uuid id PK
        string code UK
        string name
        string address
        string status
        datetime created_at
        datetime updated_at
    }

    ROOM {
        uuid id PK
        uuid branch_id FK
        string code
        string name
        int capacity
        json equipment
        string status
    }

    COURSE {
        uuid id PK
        string code UK
        string name
        string level
        int default_tuition_fee
        string status
    }

    DEPARTMENT {
        uuid id PK
        string code UK
        string name
        string status
    }

    POSITION {
        uuid id PK
        string code UK
        string name
        string status
    }

    SPECIALTY {
        uuid id PK
        string code UK
        string name
        string status
    }

    STAFF {
        uuid id PK
        string code UK
        uuid branch_id FK
        uuid department_id FK
        uuid position_id FK
        uuid specialty_id FK
        string name
        string type
        string phone
        string email UK
        string status
        date start_date
        date birth_date
        string gender
        string citizen_id UK
        string address
        string major
        string degree
        int experience_years
        json languages
        json skills
        datetime deleted_at
    }

    STAFF_CERTIFICATE {
        uuid id PK
        uuid staff_id FK
        string title
        string issuer
        date issued_at
        date expires_at
        boolean no_expiration
        uuid file_id FK
        string note
    }

    STUDENT {
        uuid id PK
        string code UK
        uuid branch_id FK
        string name
        string gender
        date birth_date
        string phone
        string email
        string avatar_url
        string status
        date enrollment_date
        string note
        datetime deleted_at
        datetime created_at
        datetime updated_at
    }

    STUDENT_GUARDIAN {
        uuid id PK
        uuid student_id FK
        string name
        string phone
        string relationship
        boolean is_primary
    }

    CLASS {
        uuid id PK
        string code UK
        uuid course_id FK
        string name
        int max_size
        date start_date
        date end_date
        string status
        string note
        datetime deleted_at
    }

    CLASS_ROOM {
        uuid id PK
        uuid class_id FK
        uuid room_id FK
    }

    CLASS_STAFF {
        uuid id PK
        uuid class_id FK
        uuid staff_id FK
        string role
    }

    CLASS_WEEKLY_SCHEDULE {
        uuid id PK
        uuid class_id FK
        int weekday
        time start_time
        time end_time
    }

    ENROLLMENT {
        uuid id PK
        uuid student_id FK
        uuid class_id FK
        date enrolled_at
        date ended_at
        string status
        string reason
        boolean is_current
    }

    STUDENT_STATUS_HISTORY {
        uuid id PK
        uuid student_id FK
        string from_status
        string to_status
        date from_date
        date to_date
        string reason
        uuid actor_id FK
        datetime created_at
    }

    SCHEDULE {
        uuid id PK
        uuid class_id FK
        uuid teacher_id FK
        uuid room_id FK
        uuid branch_id FK
        datetime start_at
        datetime end_at
        string status
        string lesson_note
        string teacher_note
        uuid parent_schedule_id FK
        datetime cancelled_at
    }

    ATTENDANCE_RECORD {
        uuid id PK
        uuid schedule_id FK
        uuid student_id FK
        datetime checked_in_at
    }

    HOMEWORK {
        uuid id PK
        uuid class_id FK
        uuid schedule_id FK
        string title
        datetime deadline
        string status
        string note
        uuid created_by FK
    }

    HOMEWORK_SUBMISSION {
        uuid id PK
        uuid homework_id FK
        uuid student_id FK
        string status
        datetime submitted_at
        decimal score
        decimal max_score
        string note
        uuid marked_by FK
    }

    SCORE {
        uuid id PK
        uuid student_id FK
        uuid class_id FK
        uuid schedule_id FK
        uuid teacher_id FK
        string title
        string subject
        date score_date
        decimal score
        decimal max_score
        int rank
        string note
    }

    STUDENT_CERTIFICATE {
        uuid id PK
        uuid student_id FK
        uuid course_id FK
        string title
        date issued_at
        date expected_at
        string status
        string issuer
        decimal score
        uuid file_id FK
        string note
    }

    DOCUMENT {
        uuid id PK
        uuid file_id FK
        string title
        string type
        uuid owner_id FK
        datetime created_at
        datetime updated_at
    }

    CLASS_DOCUMENT {
        uuid id PK
        uuid class_id FK
        uuid document_id FK
    }

    BRANCH ||--o{ ROOM : contains
    BRANCH ||--o{ STAFF : employs
    BRANCH ||--o{ STUDENT : manages
    BRANCH ||--o{ SCHEDULE : scopes

    DEPARTMENT ||--o{ STAFF : groups
    POSITION ||--o{ STAFF : assigns
    SPECIALTY ||--o{ STAFF : classifies
    STAFF ||--o{ STAFF_CERTIFICATE : owns

    STUDENT ||--o{ STUDENT_GUARDIAN : has
    STUDENT ||--o{ ENROLLMENT : enrolls
    STUDENT ||--o{ STUDENT_STATUS_HISTORY : changes
    STUDENT ||--o{ ATTENDANCE_RECORD : attends
    STUDENT ||--o{ HOMEWORK_SUBMISSION : submits
    STUDENT ||--o{ SCORE : receives
    STUDENT ||--o{ STUDENT_CERTIFICATE : earns

    COURSE ||--o{ CLASS : defines
    COURSE ||--o{ STUDENT_CERTIFICATE : certifies

    STAFF ||--o{ CLASS_STAFF : assigned
    ROOM ||--o{ CLASS_ROOM : assigned
    CLASS ||--o{ CLASS_ROOM : uses_rooms
    CLASS ||--o{ CLASS_STAFF : has_staff
    CLASS ||--o{ CLASS_WEEKLY_SCHEDULE : repeats
    CLASS ||--o{ ENROLLMENT : contains
    CLASS ||--o{ SCHEDULE : generates
    CLASS ||--o{ HOMEWORK : assigns
    CLASS ||--o{ SCORE : records
    CLASS ||--o{ CLASS_DOCUMENT : has_documents
    DOCUMENT ||--o{ CLASS_DOCUMENT : assigned_to_classes

    STAFF ||--o{ SCHEDULE : teaches
    ROOM ||--o{ SCHEDULE : hosts
    SCHEDULE ||--o{ ATTENDANCE_RECORD : records_presence
    SCHEDULE ||--o{ HOMEWORK : creates
    SCHEDULE ||--o{ SCORE : assesses

    HOMEWORK ||--o{ HOMEWORK_SUBMISSION : receives
```

## 2. ERD tài chính

```mermaid
erDiagram
    STUDENT {
        uuid id PK
        string code UK
        string name
    }

    COURSE {
        uuid id PK
        string code UK
        string name
    }

    CLASS {
        uuid id PK
        string code UK
        string name
    }

    BRANCH {
        uuid id PK
        string code UK
        string name
    }

    STAFF {
        uuid id PK
        string code UK
        string name
    }

    FINANCE_TRANSACTION {
        uuid id PK
        string code UK
        uuid student_id FK
        uuid class_id FK
        uuid branch_id FK
        int tuition_fee
        int promotion_amount
        int voucher_amount
        int discount_amount
        int scholarship_amount
        int payable_amount
        int paid_amount
        int refunded_amount
        int debt_amount
        string status
        date due_date
        uuid collector_id FK
        string note
        datetime created_at
        datetime updated_at
    }

    PAYMENT {
        uuid id PK
        uuid transaction_id FK
        int amount
        string method
        date paid_at
        string external_reference
        string status
        uuid collector_id FK
        string note
    }

    RECEIPT {
        uuid id PK
        string code UK
        uuid payment_id FK
        uuid transaction_id FK
        string status
        datetime issued_at
        uuid issued_by FK
        datetime cancelled_at
        uuid cancelled_by FK
        string cancel_reason
    }

    REFUND {
        uuid id PK
        uuid transaction_id FK
        uuid payment_id FK
        int amount
        string method
        string reason
        string status
        uuid created_by FK
        datetime created_at
    }

    DEBT_SCHEDULE {
        uuid id PK
        uuid transaction_id FK
        int amount
        date due_date
        string status
        string note
    }

    PROMOTION {
        uuid id PK
        string code UK
        string name
        string discount_type
        int discount_value
        date valid_from
        date valid_to
        string status
    }

    VOUCHER {
        uuid id PK
        string code UK
        string discount_type
        int discount_value
        date valid_from
        date valid_to
        int usage_limit
        string status
    }

    SCHOLARSHIP {
        uuid id PK
        string code UK
        string name
        string discount_type
        int discount_value
        date valid_from
        date valid_to
        string status
    }

    TRANSACTION_PROMOTION {
        uuid id PK
        uuid transaction_id FK
        uuid promotion_id FK
        int applied_amount
    }

    TRANSACTION_VOUCHER {
        uuid id PK
        uuid transaction_id FK
        uuid voucher_id FK
        int applied_amount
    }

    TRANSACTION_SCHOLARSHIP {
        uuid id PK
        uuid transaction_id FK
        uuid scholarship_id FK
        int applied_amount
    }

    MANUAL_DISCOUNT {
        uuid id PK
        uuid transaction_id FK
        int amount
        string reason
        uuid approved_by FK
        datetime created_at
    }

    QR_PAYMENT {
        uuid id PK
        uuid transaction_id FK
        int amount
        string qr_content
        string status
        datetime expires_at
        string external_reference
    }

    STUDENT ||--o{ FINANCE_TRANSACTION : owes
    CLASS ||--o{ FINANCE_TRANSACTION : relates_to
    BRANCH ||--o{ FINANCE_TRANSACTION : receives_at
    STAFF ||--o{ FINANCE_TRANSACTION : collects

    FINANCE_TRANSACTION ||--o{ PAYMENT : paid_by
    FINANCE_TRANSACTION ||--o{ RECEIPT : produces
    FINANCE_TRANSACTION ||--o{ REFUND : refunds
    FINANCE_TRANSACTION ||--o{ DEBT_SCHEDULE : schedules
    FINANCE_TRANSACTION ||--o{ MANUAL_DISCOUNT : discounts
    FINANCE_TRANSACTION ||--o{ QR_PAYMENT : requests

    PAYMENT ||--o| RECEIPT : documented_by
    PAYMENT ||--o{ REFUND : reversed_by

    FINANCE_TRANSACTION ||--o{ TRANSACTION_PROMOTION : applies
    PROMOTION ||--o{ TRANSACTION_PROMOTION : used_in
    FINANCE_TRANSACTION ||--o{ TRANSACTION_VOUCHER : applies
    VOUCHER ||--o{ TRANSACTION_VOUCHER : used_in
    FINANCE_TRANSACTION ||--o{ TRANSACTION_SCHOLARSHIP : applies
    SCHOLARSHIP ||--o{ TRANSACTION_SCHOLARSHIP : used_in
```

## 3. ERD tài khoản, phân quyền, thông báo và audit

```mermaid
erDiagram
    STAFF {
        uuid id PK
        string code UK
        string name
    }

    USER {
        uuid id PK
        uuid staff_id FK
        string email UK
        string password_hash
        string status
        datetime last_login_at
        datetime locked_at
        datetime created_at
    }

    AUTH_SESSION {
        uuid id PK
        uuid user_id FK
        string refresh_token_hash
        datetime expires_at
        datetime revoked_at
        string ip_address
        string user_agent
    }

    ROLE {
        uuid id PK
        string code UK
        string name
    }

    PERMISSION {
        uuid id PK
        string code UK
        string name
    }

    USER_ROLE {
        uuid user_id PK,FK
        uuid role_id PK,FK
    }

    ROLE_PERMISSION {
        uuid role_id PK,FK
        uuid permission_id PK,FK
    }

    NOTIFICATION {
        uuid id PK
        uuid user_id FK
        string type
        string title
        string content
        string target_path
        datetime read_at
        datetime created_at
    }

    MESSAGE_JOB {
        uuid id PK
        uuid created_by FK
        string audience
        string title
        string content
        string status
        int recipient_count
        datetime created_at
    }

    MESSAGE_CHANNEL {
        uuid id PK
        uuid message_job_id FK
        string channel
        string status
    }

    MESSAGE_RECIPIENT {
        uuid id PK
        uuid message_job_id FK
        string recipient_type
        uuid recipient_id
        string delivery_status
        datetime delivered_at
        string error_message
    }

    FILE_OBJECT {
        uuid id PK
        string file_name
        string mime_type
        bigint size_bytes
        string storage_key
        uuid uploaded_by FK
        datetime created_at
    }

    AUDIT_LOG {
        uuid id PK
        uuid actor_user_id FK
        string entity_type
        uuid entity_id
        string action
        json before_data
        json after_data
        string note
        datetime created_at
    }

    STAFF ||--o| USER : has
    USER ||--o{ AUTH_SESSION : opens
    USER ||--o{ USER_ROLE : assigned
    ROLE ||--o{ USER_ROLE : contains
    ROLE ||--o{ ROLE_PERMISSION : grants
    PERMISSION ||--o{ ROLE_PERMISSION : included

    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ MESSAGE_JOB : creates
    MESSAGE_JOB ||--o{ MESSAGE_CHANNEL : sends_via
    MESSAGE_JOB ||--o{ MESSAGE_RECIPIENT : targets

    USER ||--o{ FILE_OBJECT : uploads
    USER ||--o{ AUDIT_LOG : acts
```

## 4. Các quyết định thiết kế quan trọng

1. **Không đặt `class_id`, `course_id`, `teacher_id` trực tiếp làm nguồn sự thật duy nhất trên `student`.**  
   Quan hệ học viên–lớp nên đi qua `ENROLLMENT` để giữ lịch sử chuyển lớp, bảo lưu, nghỉ học và gia hạn.

2. **`CLASS_WEEKLY_SCHEDULE` là lịch học mẫu hàng tuần; `SCHEDULE` là từng buổi học thực tế.**  
   Việc đổi giáo viên, phòng hoặc giờ của một buổi không làm thay đổi toàn bộ lịch mẫu.

3. **Điểm danh được lưu trực tiếp tại `ATTENDANCE_RECORD`.**  
   Mỗi record xác nhận một học viên có mặt trong một buổi học và lưu thời điểm
   check-in. Không có quy trình mở/chốt phiên điểm danh.

4. **Tài chính được tổng hợp tại `FINANCE_TRANSACTION`.**  
   Khi payment, refund, promotion, voucher, scholarship hoặc manual discount
   thay đổi, service tính lại các số tiền và trạng thái giao dịch cha trong cùng
   transaction. CRUD hiện tại dùng xóa vật lý theo phạm vi đã chốt.

5. **Các giá trị tổng hợp** như `promotion_amount`, `voucher_amount`,
   `discount_amount`, `scholarship_amount`, `payable_amount`, `paid_amount`,
   `refunded_amount` và `debt_amount` do backend tính, không nhận trực tiếp từ client.

6. **Polymorphic recipient/audit** (`recipient_type + recipient_id`, `entity_type + entity_id`) thuận tiện cho API hiện tại nhưng không có foreign key vật lý đầy đủ. Nếu cần tính toàn vẹn tuyệt đối, nên tách bảng recipient/audit theo từng loại entity.

## 5. Unique/index đề xuất

- `student.code`, `staff.code`, `class.code`, `course.code`, `finance_transaction.code`, `receipt.code` unique.
- `staff.email`, `"user".email`, `staff.citizen_id` unique khi khác `NULL`.
- `class_staff(class_id, staff_id)` unique.
- Partial unique `enrollment(student_id, class_id) WHERE is_current = true`.
- `class_weekly_schedule(class_id, weekday, start_time)` unique.
- `attendance_record(schedule_id, student_id)` unique.
- `homework_submission(homework_id, student_id)` unique.
- `receipt(payment_id)` unique, bảo đảm quan hệ 1–1.
- `user_role(user_id, role_id)` và `role_permission(role_id, permission_id)` unique; hai bảng vẫn có `id` UUID riêng.
- Index cho `schedule(teacher_id, start_at, end_at)` và `schedule(room_id, start_at, end_at)` để kiểm tra trùng lịch.
- Index cho `finance_transaction(student_id, status, due_date)`.
- Index cho `notification(user_id, read_at, created_at)`.
- `class_room(class_id, room_id)` unique.
- `class_document(class_id, document_id)` unique.
- Tất cả 49 bảng có `id`, `created_at`, `updated_at`, `created_by`, `updated_by`; `staff`, `student`, `class` có thêm `deleted_at`.

## 6. Quy ước nghiệp vụ đã chốt

- Học viên có thể có nhiều enrollment hiện hành, nhưng chỉ một enrollment hiện hành trong cùng một lớp.
- Mỗi `class` thuộc đúng một `course` qua `class.course_id`; một khóa học có
  thể có nhiều lớp.
- `enrollment` và `finance_transaction` chỉ giữ `class_id`; khóa học được truy
  ngược qua `class.course_id` để tránh dữ liệu trùng lặp và sai lệch.
- `class` không giữ trực tiếp `branch_id`, `room_id` hay `teacher_id`. Quan hệ
  phòng và nhân sự đi qua `class_room`, `class_staff`; `class_staff.role` phân
  biệt `teacher` và `assistant`.
- Cơ sở của lớp được suy ra từ `class_room.room_id → room.branch_id`.
- `student.branch_id` là cơ sở trực tiếp quản lý học viên.
- Một finance transaction đại diện một đợt thu và có thể nhận nhiều ưu đãi cùng loại.
- Receipt quan hệ 1–1 với payment.
- Bảo lưu kết thúc enrollment cũ; khi học lại tạo enrollment mới.
- `file_object` chỉ lưu metadata; dữ liệu file nằm trên object storage.
- Tất cả foreign key vật lý dùng `ON DELETE CASCADE`.
- `message_recipient(recipient_type, recipient_id)` và
  `audit_log(entity_type, entity_id)` là quan hệ polymorphic, được xử lý tại
  service trong cùng transaction vì không có foreign key vật lý.
- Tên bảng tài khoản là `"user"`; tên entity/service/API vẫn là
  `UserAccountEntity` và `/user-account` để giữ contract hiện tại.

## 7. Data dictionary — mô tả các field

> Quy ước: **PK** = khóa chính, **FK** = khóa ngoại, **UK** = unique. Mọi bảng
> có năm field nền `id`, `created_at`, `updated_at`, `created_by`, `updated_by`;
> data dictionary bên dưới tập trung vào field nghiệp vụ và có thể không lặp lại
> toàn bộ năm field này.

### 7.1 Danh mục và tổ chức

#### BRANCH — Cơ sở/trung tâm

| Field        | Mô tả                                             |
| ------------ | ------------------------------------------------- |
| `id`         | Khóa chính nội bộ của cơ sở.                      |
| `code`       | Mã cơ sở dùng hiển thị/tìm kiếm, không trùng.     |
| `name`       | Tên cơ sở.                                        |
| `address`    | Địa chỉ cơ sở.                                    |
| `status`     | Trạng thái hoạt động, ví dụ `active`, `inactive`. |
| `created_at` | Thời điểm tạo bản ghi.                            |
| `updated_at` | Thời điểm cập nhật gần nhất.                      |

#### ROOM — Phòng học

| Field       | Mô tả                                                                  |
| ----------- | ---------------------------------------------------------------------- |
| `id`        | Khóa chính phòng học.                                                  |
| `branch_id` | Cơ sở sở hữu phòng.                                                    |
| `code`      | Mã phòng nội bộ, ví dụ `R201`.                                         |
| `name`      | Tên hiển thị, ví dụ `P.201`.                                           |
| `capacity`  | Sức chứa tối đa của phòng.                                             |
| `equipment` | Danh sách thiết bị trong phòng, lưu JSON nếu chưa cần chuẩn hóa riêng. |
| `status`    | Trạng thái phòng: đang dùng, bảo trì, ngưng sử dụng.                   |

#### COURSE — Khóa học/chương trình học

| Field                 | Mô tả                                                               |
| --------------------- | ------------------------------------------------------------------- |
| `id`                  | Khóa chính khóa học.                                                |
| `code`                | Mã khóa học duy nhất.                                               |
| `name`                | Tên khóa học.                                                       |
| `level`               | Cấp độ/trình độ của khóa học.                                       |
| `default_tuition_fee` | Học phí mặc định, đơn vị VND, dùng làm giá gợi ý khi tạo khoản thu. |
| `status`              | Trạng thái khóa học.                                                |

#### DEPARTMENT — Bộ phận

| Field    | Mô tả                                |
| -------- | ------------------------------------ |
| `id`     | Khóa chính bộ phận.                  |
| `code`   | Mã bộ phận duy nhất.                 |
| `name`   | Tên bộ phận, ví dụ Đào tạo, Kế toán. |
| `status` | Trạng thái sử dụng.                  |

#### POSITION — Chức vụ

| Field    | Mô tả                |
| -------- | -------------------- |
| `id`     | Khóa chính chức vụ.  |
| `code`   | Mã chức vụ duy nhất. |
| `name`   | Tên chức vụ.         |
| `status` | Trạng thái sử dụng.  |

#### SPECIALTY — Chuyên môn

| Field    | Mô tả                               |
| -------- | ----------------------------------- |
| `id`     | Khóa chính chuyên môn.              |
| `code`   | Mã chuyên môn duy nhất.             |
| `name`   | Tên chuyên môn, ví dụ IELTS, TOEIC. |
| `status` | Trạng thái sử dụng.                 |

### 7.2 Nhân sự

#### STAFF — Nhân sự/giáo viên

| Field              | Mô tả                                                      |
| ------------------ | ---------------------------------------------------------- |
| `id`               | Khóa chính nhân sự.                                        |
| `code`             | Mã nhân sự duy nhất, ví dụ `NS001`.                        |
| `branch_id`        | Cơ sở làm việc chính.                                      |
| `department_id`    | Bộ phận hiện tại.                                          |
| `position_id`      | Chức vụ hiện tại.                                          |
| `specialty_id`     | Chuyên môn chính; có thể null với nhân sự không giảng dạy. |
| `name`             | Họ tên đầy đủ.                                             |
| `type`             | Loại nhân sự, ví dụ `teacher`, `staff`.                    |
| `phone`            | Số điện thoại.                                             |
| `email`            | Email công việc; nên unique khi có tài khoản.              |
| `status`           | Trạng thái: `active`, `probation`, `paused`, `inactive`.   |
| `start_date`       | Ngày bắt đầu làm việc.                                     |
| `birth_date`       | Ngày sinh.                                                 |
| `gender`           | Giới tính theo enum hệ thống.                              |
| `citizen_id`       | CCCD/định danh cá nhân; unique nếu có.                     |
| `address`          | Địa chỉ liên hệ.                                           |
| `major`            | Chuyên ngành đào tạo.                                      |
| `degree`           | Bằng cấp cao nhất hoặc mô tả học vị.                       |
| `experience_years` | Số năm kinh nghiệm.                                        |
| `languages`        | Danh sách ngoại ngữ/chứng chỉ ngôn ngữ.                    |
| `skills`           | Danh sách kỹ năng chuyên môn.                              |
| `deleted_at`       | Thời điểm xóa mềm; null nghĩa là còn hiệu lực.             |

#### STAFF_CERTIFICATE — Chứng chỉ nhân sự

| Field           | Mô tả                                 |
| --------------- | ------------------------------------- |
| `id`            | Khóa chính chứng chỉ.                 |
| `staff_id`      | Nhân sự sở hữu chứng chỉ.             |
| `title`         | Tên chứng chỉ.                        |
| `issuer`        | Đơn vị cấp.                           |
| `issued_at`     | Ngày cấp.                             |
| `expires_at`    | Ngày hết hạn; null nếu không hết hạn. |
| `no_expiration` | Đánh dấu chứng chỉ không có thời hạn. |
| `file_id`       | File scan/minh chứng đính kèm.        |
| `note`          | Ghi chú bổ sung.                      |

### 7.3 Học viên và ghi danh

#### STUDENT — Học viên

| Field             | Mô tả                                                  |
| ----------------- | ------------------------------------------------------ |
| `id`              | Khóa chính học viên.                                   |
| `code`            | Mã học viên duy nhất, ví dụ `HV001248`.                |
| `branch_id`       | Cơ sở quản lý chính của học viên.                      |
| `name`            | Họ tên học viên.                                       |
| `gender`          | Giới tính.                                             |
| `birth_date`      | Ngày sinh.                                             |
| `phone`           | Số điện thoại học viên.                                |
| `email`           | Email học viên.                                        |
| `avatar_url`      | URL ảnh đại diện.                                      |
| `status`          | `active`, `reserved`, `stopped`, `completed`, `trial`. |
| `enrollment_date` | Ngày học viên bắt đầu đăng ký vào trung tâm.           |
| `note`            | Ghi chú chung.                                         |
| `deleted_at`      | Thời điểm xóa mềm.                                     |
| `created_at`      | Thời điểm tạo hồ sơ.                                   |
| `updated_at`      | Thời điểm cập nhật gần nhất.                           |

#### STUDENT_GUARDIAN — Phụ huynh/người giám hộ

| Field          | Mô tả                                              |
| -------------- | -------------------------------------------------- |
| `id`           | Khóa chính người giám hộ.                          |
| `student_id`   | Học viên được giám hộ.                             |
| `name`         | Họ tên phụ huynh/người giám hộ.                    |
| `phone`        | Số điện thoại liên hệ.                             |
| `relationship` | Quan hệ với học viên: cha, mẹ, người giám hộ khác. |
| `is_primary`   | Liên hệ chính nhận thông báo và chăm sóc.          |

#### ENROLLMENT — Ghi danh học viên vào lớp

| Field         | Mô tả                                                                                   |
| ------------- | --------------------------------------------------------------------------------------- |
| `id`          | Khóa chính lượt ghi danh.                                                               |
| `student_id`  | Học viên được ghi danh.                                                                 |
| `class_id`    | Lớp được xếp vào.                                                                       |
| `enrolled_at` | Ngày bắt đầu học trong lớp.                                                             |
| `ended_at`    | Ngày kết thúc/rời lớp; null khi đang học.                                               |
| `status`      | Trạng thái ghi danh, ví dụ `active`, `reserved`, `transferred`, `completed`, `stopped`. |
| `reason`      | Lý do chuyển lớp, nghỉ, bảo lưu hoặc kết thúc.                                          |
| `is_current`  | Đánh dấu ghi danh hiện hành.                                                            |

#### STUDENT_STATUS_HISTORY — Lịch sử trạng thái học viên

| Field         | Mô tả                                           |
| ------------- | ----------------------------------------------- |
| `id`          | Khóa chính lịch sử.                             |
| `student_id`  | Học viên bị thay đổi trạng thái.                |
| `from_status` | Trạng thái trước thay đổi.                      |
| `to_status`   | Trạng thái sau thay đổi.                        |
| `from_date`   | Ngày bắt đầu hiệu lực của thay đổi/bảo lưu.     |
| `to_date`     | Ngày kết thúc dự kiến, thường dùng cho bảo lưu. |
| `reason`      | Lý do thay đổi.                                 |
| `actor_id`    | Nhân sự/tài khoản thực hiện.                    |
| `created_at`  | Thời điểm ghi nhận.                             |

### 7.4 Lớp học và lịch học

#### CLASS — Lớp học

| Field        | Mô tả                                       |
| ------------ | ------------------------------------------- |
| `id`         | Khóa chính lớp.                             |
| `code`       | Mã lớp duy nhất.                            |
| `course_id`  | Khóa học của lớp; bắt buộc.                 |
| `name`       | Tên lớp.                                    |
| `max_size`   | Sĩ số tối đa.                               |
| `start_date` | Ngày khai giảng.                            |
| `end_date`   | Ngày kết thúc dự kiến/thực tế.              |
| `status`     | `active`, `upcoming`, `finished`, `paused`. |
| `note`       | Ghi chú quản lý lớp.                        |
| `deleted_at` | Thời điểm xóa mềm.                          |

#### CLASS_ROOM — Phòng học của lớp

| Field      | Mô tả                       |
| ---------- | --------------------------- |
| `id`       | Khóa chính UUID.            |
| `class_id` | Lớp được gắn phòng.         |
| `room_id`  | Phòng được sử dụng cho lớp. |

Unique `(class_id, room_id)` ngăn gắn trùng một phòng cho cùng lớp. Một lớp có
thể có nhiều phòng.

#### CLASS_STAFF — Giáo viên và trợ giảng của lớp

| Field      | Mô tả                               |
| ---------- | ----------------------------------- |
| `id`       | Khóa chính UUID.                    |
| `class_id` | Lớp được phân công.                 |
| `staff_id` | Nhân sự được phân công.             |
| `role`     | Vai trò `teacher` hoặc `assistant`. |

Unique `(class_id, staff_id)` bảo đảm một nhân sự không bị phân công lặp
trong cùng một lớp.

#### CLASS_WEEKLY_SCHEDULE — Lịch học mẫu theo tuần

| Field        | Mô tả                                                   |
| ------------ | ------------------------------------------------------- |
| `id`         | Khóa chính lịch mẫu.                                    |
| `class_id`   | Lớp áp dụng lịch này.                                   |
| `weekday`    | Thứ trong tuần theo ISO, `1` là Thứ 2, `7` là Chủ nhật. |
| `start_time` | Giờ bắt đầu mặc định.                                   |
| `end_time`   | Giờ kết thúc mặc định.                                  |

#### SCHEDULE — Buổi học thực tế

| Field                | Mô tả                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------- |
| `id`                 | Khóa chính buổi học.                                                                                        |
| `class_id`           | Lớp của buổi học.                                                                                           |
| `teacher_id`         | Giáo viên thực tế của buổi; có thể khác giáo viên mặc định của lớp.                                         |
| `room_id`            | Phòng thực tế của buổi.                                                                                     |
| `branch_id`          | Cơ sở diễn ra buổi học.                                                                                     |
| `start_at`           | Ngày giờ bắt đầu có timezone.                                                                               |
| `end_at`             | Ngày giờ kết thúc có timezone.                                                                              |
| `status`             | PostgreSQL enum `schedule_status_enum`: `active`, `upcoming`, `checked`, `conflict`, `cancelled`, `makeup`. |
| `lesson_note`        | Nội dung/bài học của buổi.                                                                                  |
| `teacher_note`       | Ghi chú riêng của giáo viên.                                                                                |
| `parent_schedule_id` | Buổi gốc khi đây là bản sao hoặc buổi học bù.                                                               |
| `cancelled_at`       | Thời điểm hủy buổi học.                                                                                     |

### 7.5 Điểm danh, bài tập, điểm số và tài liệu

#### ATTENDANCE_RECORD — Ghi nhận học viên có mặt

| Field           | Mô tả                                   |
| --------------- | --------------------------------------- |
| `id`            | Khóa chính record.                      |
| `schedule_id`   | Buổi học được ghi nhận có mặt.          |
| `student_id`    | Học viên có mặt.                        |
| `checked_in_at` | Ngày giờ check-in thực tế, có timezone. |

Unique `(schedule_id, student_id)` bảo đảm mỗi học viên chỉ được ghi nhận một
lần trong cùng một buổi học. Không có record nghĩa là chưa ghi nhận có mặt.

#### HOMEWORK — Bài tập được giao

| Field         | Mô tả                                                          |
| ------------- | -------------------------------------------------------------- |
| `id`          | Khóa chính bài tập.                                            |
| `class_id`    | Lớp nhận bài tập.                                              |
| `schedule_id` | Buổi học phát sinh bài tập; có thể null với bài tập chung.     |
| `title`       | Tiêu đề bài tập.                                               |
| `deadline`    | Hạn nộp.                                                       |
| `status`      | Trạng thái phát hành, ví dụ `assigned`, `closed`, `cancelled`. |
| `note`        | Yêu cầu hoặc ghi chú.                                          |
| `created_by`  | Người giao bài.                                                |

#### HOMEWORK_SUBMISSION — Bài nộp của học viên

| Field          | Mô tả                              |
| -------------- | ---------------------------------- |
| `id`           | Khóa chính bài nộp.                |
| `homework_id`  | Bài tập tương ứng.                 |
| `student_id`   | Học viên nộp bài.                  |
| `status`       | `submitted`, `missing`, `late`.    |
| `submitted_at` | Thời điểm nộp.                     |
| `score`        | Điểm đạt được; null khi chưa chấm. |
| `max_score`    | Điểm tối đa.                       |
| `note`         | Nhận xét hoặc ghi chú.             |
| `marked_by`    | Giáo viên/người chấm.              |

#### SCORE — Điểm kiểm tra/đánh giá

| Field         | Mô tả                                     |
| ------------- | ----------------------------------------- |
| `id`          | Khóa chính điểm số.                       |
| `student_id`  | Học viên nhận điểm.                       |
| `class_id`    | Lớp liên quan.                            |
| `schedule_id` | Buổi học/kiểm tra liên quan; có thể null. |
| `teacher_id`  | Giáo viên chấm/ghi điểm.                  |
| `title`       | Tên bài kiểm tra/đánh giá.                |
| `subject`     | Môn hoặc kỹ năng được đánh giá.           |
| `score_date`  | Ngày kiểm tra/chấm điểm.                  |
| `score`       | Điểm đạt được.                            |
| `max_score`   | Điểm tối đa.                              |
| `rank`        | Xếp hạng trong nhóm/lớp nếu có.           |
| `note`        | Nhận xét.                                 |

#### STUDENT_CERTIFICATE — Chứng chỉ học viên

| Field         | Mô tả                                       |
| ------------- | ------------------------------------------- |
| `id`          | Khóa chính chứng chỉ.                       |
| `student_id`  | Học viên được cấp.                          |
| `course_id`   | Khóa học làm căn cứ cấp.                    |
| `title`       | Tên chứng chỉ.                              |
| `issued_at`   | Ngày cấp thực tế.                           |
| `expected_at` | Ngày dự kiến cấp.                           |
| `status`      | Trạng thái: chưa cấp, chờ cấp, đã cấp, hủy. |
| `issuer`      | Đơn vị cấp.                                 |
| `score`       | Điểm/xếp loại ghi trên chứng chỉ nếu có.    |
| `file_id`     | File chứng chỉ điện tử.                     |
| `note`        | Ghi chú.                                    |

#### DOCUMENT — Tài liệu

| Field        | Mô tả                                              |
| ------------ | -------------------------------------------------- |
| `id`         | Khóa chính tài liệu.                               |
| `file_id`    | File vật lý trong kho file.                        |
| `title`      | Tên hiển thị tài liệu.                             |
| `type`       | Loại file: `docx`, `pdf`, `pptx`, `xlsx`, `other`. |
| `owner_id`   | Người sở hữu/upload.                               |
| `created_at` | Thời điểm tạo.                                     |
| `updated_at` | Thời điểm cập nhật.                                |

#### CLASS_DOCUMENT — Gán tài liệu cho lớp

| Field         | Mô tả                         |
| ------------- | ----------------------------- |
| `id`          | Khóa chính UUID.              |
| `class_id`    | Lớp được gán tài liệu.        |
| `document_id` | Tài liệu được dùng trong lớp. |

Unique `(class_id, document_id)` ngăn gán trùng. Một lớp có nhiều tài liệu và
một tài liệu có thể được sử dụng cho nhiều lớp.

### 7.6 Tài chính

#### FINANCE_TRANSACTION — Khoản phải thu học phí

| Field                | Mô tả                                              |
| -------------------- | -------------------------------------------------- |
| `id`                 | Khóa chính khoản phải thu.                         |
| `code`               | Mã giao dịch duy nhất.                             |
| `student_id`         | Học viên phải thanh toán.                          |
| `class_id`           | Lớp liên quan.                                     |
| `branch_id`          | Cơ sở ghi nhận doanh thu.                          |
| `tuition_fee`        | Học phí gốc.                                       |
| `promotion_amount`   | Tổng giảm do chương trình khuyến mãi.              |
| `voucher_amount`     | Tổng giảm do voucher.                              |
| `discount_amount`    | Tổng giảm thủ công/chính sách khác.                |
| `scholarship_amount` | Tổng giảm do học bổng.                             |
| `payable_amount`     | Số phải trả sau giảm; backend tính.                |
| `paid_amount`        | Tổng tiền đã thu hợp lệ; backend tính từ payment.  |
| `refunded_amount`    | Tổng tiền đã hoàn.                                 |
| `debt_amount`        | Công nợ còn lại; backend tính.                     |
| `status`             | `paid`, `partial`, `debt`, `overdue`, `cancelled`. |
| `due_date`           | Hạn thanh toán.                                    |
| `collector_id`       | Nhân sự phụ trách thu/ghi nhận gần nhất.           |
| `note`               | Ghi chú nghiệp vụ.                                 |
| `created_at`         | Thời điểm tạo khoản phải thu.                      |
| `updated_at`         | Thời điểm cập nhật gần nhất.                       |

#### PAYMENT — Lần thanh toán

| Field                | Mô tả                                                         |
| -------------------- | ------------------------------------------------------------- |
| `id`                 | Khóa chính payment.                                           |
| `transaction_id`     | Khoản phải thu được thanh toán.                               |
| `amount`             | Số tiền thanh toán, VND.                                      |
| `method`             | `qr`, `cash`, `transfer`, `card`.                             |
| `paid_at`            | Ngày thanh toán.                                              |
| `external_reference` | Mã tham chiếu ngân hàng/cổng thanh toán.                      |
| `status`             | Trạng thái payment: pending, successful, cancelled, reversed. |
| `collector_id`       | Nhân sự ghi nhận/thu tiền.                                    |
| `note`               | Ghi chú.                                                      |

#### RECEIPT — Phiếu thu/biên lai

| Field            | Mô tả                                |
| ---------------- | ------------------------------------ |
| `id`             | Khóa chính phiếu thu.                |
| `code`           | Số phiếu thu duy nhất.               |
| `payment_id`     | Payment làm căn cứ lập phiếu.        |
| `transaction_id` | Khoản phải thu liên quan.            |
| `status`         | Trạng thái phiếu: active, cancelled. |
| `issued_at`      | Thời điểm phát hành.                 |
| `issued_by`      | Người phát hành.                     |
| `cancelled_at`   | Thời điểm hủy.                       |
| `cancelled_by`   | Người hủy.                           |
| `cancel_reason`  | Lý do hủy; bắt buộc khi hủy.         |

#### REFUND — Hoàn tiền

| Field            | Mô tả                                                 |
| ---------------- | ----------------------------------------------------- |
| `id`             | Khóa chính hoàn tiền.                                 |
| `transaction_id` | Khoản phải thu liên quan.                             |
| `payment_id`     | Payment gốc được hoàn; có thể null nếu hoàn tổng hợp. |
| `amount`         | Số tiền hoàn.                                         |
| `method`         | Phương thức hoàn.                                     |
| `reason`         | Lý do hoàn.                                           |
| `status`         | Trạng thái xử lý hoàn tiền.                           |
| `created_by`     | Người tạo yêu cầu/ghi nhận hoàn.                      |
| `created_at`     | Thời điểm tạo.                                        |

#### DEBT_SCHEDULE — Lịch công nợ

| Field            | Mô tả                              |
| ---------------- | ---------------------------------- |
| `id`             | Khóa chính kỳ công nợ.             |
| `transaction_id` | Khoản phải thu được chia lịch.     |
| `amount`         | Số tiền đến hạn của kỳ.            |
| `due_date`       | Ngày đến hạn.                      |
| `status`         | pending, paid, overdue, cancelled. |
| `note`           | Ghi chú.                           |

#### PROMOTION — Chương trình khuyến mãi

| Field            | Mô tả                                      |
| ---------------- | ------------------------------------------ |
| `id`             | Khóa chính chương trình.                   |
| `code`           | Mã khuyến mãi duy nhất.                    |
| `name`           | Tên chương trình.                          |
| `discount_type`  | Kiểu giảm: số tiền cố định hoặc phần trăm. |
| `discount_value` | Giá trị giảm theo `discount_type`.         |
| `valid_from`     | Ngày bắt đầu hiệu lực.                     |
| `valid_to`       | Ngày kết thúc hiệu lực.                    |
| `status`         | Trạng thái chương trình.                   |

#### VOUCHER — Mã ưu đãi

| Field            | Mô tả                   |
| ---------------- | ----------------------- |
| `id`             | Khóa chính voucher.     |
| `code`           | Mã voucher duy nhất.    |
| `discount_type`  | Kiểu giảm.              |
| `discount_value` | Giá trị giảm.           |
| `valid_from`     | Ngày bắt đầu.           |
| `valid_to`       | Ngày hết hạn.           |
| `usage_limit`    | Số lượt sử dụng tối đa. |
| `status`         | Trạng thái voucher.     |

#### SCHOLARSHIP — Học bổng

| Field            | Mô tả                           |
| ---------------- | ------------------------------- |
| `id`             | Khóa chính học bổng.            |
| `code`           | Mã học bổng duy nhất.           |
| `name`           | Tên học bổng.                   |
| `discount_type`  | Kiểu hỗ trợ: số tiền/phần trăm. |
| `discount_value` | Giá trị hỗ trợ.                 |
| `valid_from`     | Ngày bắt đầu hiệu lực.          |
| `valid_to`       | Ngày hết hiệu lực.              |
| `status`         | Trạng thái.                     |

#### TRANSACTION_PROMOTION / TRANSACTION_VOUCHER / TRANSACTION_SCHOLARSHIP

| Field                                            | Mô tả                                                                               |
| ------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `id`                                             | Khóa chính lần áp dụng.                                                             |
| `transaction_id`                                 | Khoản phải thu được áp ưu đãi.                                                      |
| `promotion_id` / `voucher_id` / `scholarship_id` | Chính sách ưu đãi được sử dụng.                                                     |
| `applied_amount`                                 | Số tiền giảm thực tế tại thời điểm áp dụng; lưu snapshot để tránh thay đổi lịch sử. |

#### MANUAL_DISCOUNT — Giảm học phí thủ công

| Field            | Mô tả                     |
| ---------------- | ------------------------- |
| `id`             | Khóa chính giảm giá.      |
| `transaction_id` | Khoản phải thu được giảm. |
| `amount`         | Số tiền giảm.             |
| `reason`         | Lý do/chính sách áp dụng. |
| `approved_by`    | Người phê duyệt.          |
| `created_at`     | Thời điểm ghi nhận.       |

#### QR_PAYMENT — Yêu cầu thanh toán QR

| Field                | Mô tả                               |
| -------------------- | ----------------------------------- |
| `id`                 | Khóa chính QR payment.              |
| `transaction_id`     | Khoản phải thu cần thanh toán.      |
| `amount`             | Số tiền gắn trong QR.               |
| `qr_content`         | Chuỗi dữ liệu QR.                   |
| `status`             | pending, paid, expired, cancelled.  |
| `expires_at`         | Thời điểm QR hết hạn.               |
| `external_reference` | Mã giao dịch từ đối tác thanh toán. |

### 7.7 Tài khoản và phân quyền

#### USER — Tài khoản đăng nhập

| Field           | Mô tả                                                     |
| --------------- | --------------------------------------------------------- |
| `id`            | Khóa chính tài khoản.                                     |
| `staff_id`      | Hồ sơ nhân sự gắn với tài khoản; quan hệ dự kiến 1–1.     |
| `email`         | Tên đăng nhập/email, unique.                              |
| `password_hash` | Mật khẩu đã băm; không lưu mật khẩu rõ.                   |
| `status`        | PostgreSQL enum `user_status_enum`: `ACTIVE`, `INACTIVE`. |
| `last_login_at` | Lần đăng nhập thành công gần nhất.                        |
| `locked_at`     | Thời điểm khóa tài khoản.                                 |
| `created_at`    | Thời điểm tạo tài khoản.                                  |

#### AUTH_SESSION — Phiên đăng nhập/refresh token

| Field                | Mô tả                                             |
| -------------------- | ------------------------------------------------- |
| `id`                 | Khóa chính phiên.                                 |
| `user_id`            | Tài khoản sở hữu phiên.                           |
| `refresh_token_hash` | Hash của refresh token để có thể thu hồi an toàn. |
| `expires_at`         | Thời điểm phiên hết hạn.                          |
| `revoked_at`         | Thời điểm logout/thu hồi; null khi còn hiệu lực.  |
| `ip_address`         | IP tạo phiên.                                     |
| `user_agent`         | Thông tin thiết bị/trình duyệt.                   |

#### ROLE — Vai trò

| Field  | Mô tả                            |
| ------ | -------------------------------- |
| `id`   | Khóa chính vai trò.              |
| `code` | Mã vai trò, ví dụ `super_admin`. |
| `name` | Tên hiển thị.                    |

#### PERMISSION — Quyền thao tác

| Field  | Mô tả                                                |
| ------ | ---------------------------------------------------- |
| `id`   | Khóa chính quyền.                                    |
| `code` | Mã quyền, ví dụ `students.create`, `finance.refund`. |
| `name` | Tên/mô tả quyền.                                     |

#### USER_ROLE — Gán vai trò cho tài khoản

| Field     | Mô tả                       |
| --------- | --------------------------- |
| `id`      | Khóa chính UUID riêng.      |
| `user_id` | Tài khoản được gán vai trò. |
| `role_id` | Vai trò được gán.           |

Unique `(user_id, role_id)` ngăn gán trùng một vai trò cho cùng tài khoản.

#### ROLE_PERMISSION — Gán quyền cho vai trò

| Field           | Mô tả                   |
| --------------- | ----------------------- |
| `id`            | Khóa chính UUID riêng.  |
| `role_id`       | Vai trò được cấp quyền. |
| `permission_id` | Quyền thuộc vai trò.    |

Unique `(role_id, permission_id)` ngăn cấp trùng một quyền cho cùng vai trò.

### 7.8 Thông báo, file, job và audit

#### NOTIFICATION — Thông báo trong ứng dụng

| Field         | Mô tả                                   |
| ------------- | --------------------------------------- |
| `id`          | Khóa chính thông báo.                   |
| `user_id`     | Tài khoản nhận thông báo.               |
| `type`        | Loại thông báo để FE chọn icon/hành vi. |
| `title`       | Tiêu đề.                                |
| `content`     | Nội dung.                               |
| `target_path` | Đường dẫn FE mở khi bấm thông báo.      |
| `read_at`     | Thời điểm đọc; null nghĩa là chưa đọc.  |
| `created_at`  | Thời điểm tạo.                          |

#### MESSAGE_JOB — Tác vụ gửi thông báo hàng loạt

| Field             | Mô tả                                                    |
| ----------------- | -------------------------------------------------------- |
| `id`              | Khóa chính job gửi tin.                                  |
| `created_by`      | Người tạo yêu cầu gửi.                                   |
| `audience`        | Nhóm đối tượng: selected, class, students_and_parents... |
| `title`           | Tiêu đề tin.                                             |
| `content`         | Nội dung tin.                                            |
| `status`          | queued, processing, completed, failed.                   |
| `recipient_count` | Tổng số người nhận dự kiến.                              |
| `created_at`      | Thời điểm tạo job.                                       |

#### MESSAGE_CHANNEL — Kênh gửi của message job

| Field            | Mô tả                      |
| ---------------- | -------------------------- |
| `id`             | Khóa chính.                |
| `message_job_id` | Job gửi tin.               |
| `channel`        | `in_app`, `email`, `sms`.  |
| `status`         | Trạng thái xử lý của kênh. |

#### MESSAGE_RECIPIENT — Người nhận và kết quả giao tin

| Field             | Mô tả                                                      |
| ----------------- | ---------------------------------------------------------- |
| `id`              | Khóa chính.                                                |
| `message_job_id`  | Job nguồn.                                                 |
| `recipient_type`  | Loại đối tượng nhận, ví dụ student, guardian, staff, user. |
| `recipient_id`    | ID đối tượng nhận tương ứng.                               |
| `delivery_status` | queued, sent, delivered, failed.                           |
| `delivered_at`    | Thời điểm giao thành công.                                 |
| `error_message`   | Lỗi giao tin nếu thất bại.                                 |

#### FILE_OBJECT — Metadata file

| Field         | Mô tả                                                           |
| ------------- | --------------------------------------------------------------- |
| `id`          | Khóa chính file.                                                |
| `file_name`   | Tên file gốc/hiển thị.                                          |
| `mime_type`   | MIME type.                                                      |
| `size_bytes`  | Kích thước byte.                                                |
| `storage_key` | Khóa/path trong object storage; không nhất thiết là URL public. |
| `uploaded_by` | Người upload.                                                   |
| `created_at`  | Thời điểm upload.                                               |

#### AUDIT_LOG — Nhật ký thay đổi nghiệp vụ

| Field           | Mô tả                                                      |
| --------------- | ---------------------------------------------------------- |
| `id`            | Khóa chính audit.                                          |
| `actor_user_id` | Tài khoản thực hiện thao tác.                              |
| `entity_type`   | Loại entity bị thay đổi, ví dụ student, receipt, schedule. |
| `entity_id`     | ID entity bị thay đổi.                                     |
| `action`        | Hành động: create, update, transition, cancel, refund...   |
| `before_data`   | Snapshot dữ liệu trước thay đổi.                           |
| `after_data`    | Snapshot dữ liệu sau thay đổi.                             |
| `note`          | Lý do/ghi chú nghiệp vụ.                                   |
| `created_at`    | Thời điểm xảy ra thao tác.                                 |

## 8. Các field tổng hợp không nên nhập trực tiếp

| Field API                       | Nguồn tính đề xuất                                        |
| ------------------------------- | --------------------------------------------------------- |
| `class.currentSize`             | Đếm `ENROLLMENT` hiện hành của lớp.                       |
| `student.attendanceRate`        | Tổng buổi present/late chia tổng buổi phải tham gia.      |
| `student.averageScore`          | Trung bình `SCORE.score`, cần thống nhất trọng số.        |
| `student.unmarkedHomeworkCount` | Đếm bài nộp/chưa nộp cần chấm theo nghiệp vụ.             |
| `student.tuitionStatus`         | Suy ra từ các `FINANCE_TRANSACTION` đang hiệu lực.        |
| `finance.paidAmount`            | Tổng payment thành công trừ payment bị đảo nếu có.        |
| `finance.refundedAmount`        | Tổng refund thành công.                                   |
| `finance.payableAmount`         | Học phí gốc trừ các khoản ưu đãi.                         |
| `finance.debtAmount`            | `max(payable_amount - paid_amount + refunded_amount, 0)`. |
| `schedule.attendanceSummary`    | Group/count từ `ATTENDANCE_RECORD`.                       |
