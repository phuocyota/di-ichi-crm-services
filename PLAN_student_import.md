# Plan: API Import Học viên từ Excel

## Context

Trung tâm cần import dữ liệu học viên mới từ file Excel (`New Sales 2026.xlsx`) vào hệ thống CRM. File có 3 sheet (Tháng 8/9/10), tổng ~3000 dòng, 18 cột — bao gồm thông tin học viên, phụ huynh, lớp học, học phí, và payment.

Cần xây dựng 1 API endpoint `POST /student/import` (multipart upload file `.xlsx`) thực hiện trong 1 transaction duy nhất:
- Insert học viên mới + phụ huynh + enrollment + finance transaction + payment
- **Không** update dòng trùng (`student.code`) — trả về thông tin dòng đó trong response
- **Không** auto-create class thiếu — trả về thông tin dòng đó
- `branchId` lấy từ JWT (admin đang login)

## Quyết định kiến trúc đã chốt

| Vấn đề | Quyết định |
|---|---|
| Input format | Upload file `.xlsx` (multipart/form-data) |
| Scope | Full: student + guardian + enrollment + finance transaction + payment |
| Conflict (trùng `student.code`) | Trả thông tin dòng đó trong `skipped`, **không** tạo record phụ thuộc |
| Class chưa tồn tại | Trả thông tin dòng đó trong `skipped` (status `class_not_found`) |
| BranchId | Lấy từ `user.branchId` trong JWT (sẽ mở rộng payload) |
| Response | `{ summary, skipped, created }` — `skipped` chứa rows không import được |

## Thay đổi

### 1. Mở rộng JWT payload — lấy `branchId` từ staff

**File:** `src/common/interface/jwt-payload.interface.ts`
- Thêm field optional `branchId?: string`.

**File:** `src/modules/auth/auth.service.ts`
- Tại `createLoginResponse()` (dùng chung cho 3 login flow):
  - Query `UserAccountEntity` + `staff` join → lấy `staff.branchId`.
  - Nhúng `branchId` vào JWT payload.
- Áp dụng cho cả `login()` (admin/teacher), `staffLogin()` (đã có branchId sẵn), `studentLogin()` (set null, student không thuộc branch).

**File:** `src/common/guard/auth.guard.ts` (optional)
- Không cần sửa — guard chỉ validate `userId`, `userType` rồi attach `request.user = decoded`. Nếu `branchId` có trong token thì `user.branchId` đã có sẵn.

### 2. Module mới: `student-import`

**Tạo thư mục:** `src/modules/student-import/`

```
src/modules/student-import/
├── student-import.module.ts
├── student-import.controller.ts
├── student-import.service.ts
├── excel-parser.util.ts
└── dto/
    └── import-student.dto.ts
```

**Tại sao tách module riêng?** Không phải CRUD thông thường — là operation phức tạp đa bảng với file upload. Tuân theo pattern module-based trong dự án.

**`student-import.controller.ts`**
- `POST /student/import` (gắn vào controller `StudentController` thay vì controller riêng — giữ consistency với các route `/student/*`)
- Upload file qua `@UseInterceptors(FileInterceptor('file', { ... }))`
- Validate: `file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'`
- Kích thước tối đa: 10MB

**`student-import.service.ts` — Logic chính**

```typescript
async import(file: Express.Multer.File, user: JwtPayload): Promise<ImportResponseDto> {
  const branchId = user.branchId;  // bắt buộc phải có cho admin/staff
  if (!branchId) throw new BadRequestException('User không thuộc chi nhánh nào');

  // 1. Parse Excel → rows
  const sheets = this.parseExcel(file.buffer);  // [{ sheetName, rows: RawRow[] }]

  // 2. Pre-load: courses (by level), classes (by code), staff (by name)
  const [courseMap, classMap, staffMap] = await this.preload();

  // 3. Trong 1 transaction:
  return this.dataSource.transaction(async (manager) => {
    const created: ImportCreatedDto[] = [];
    const skipped: ImportSkippedDto[] = [];

    for (const { sheetName, rows } of sheets) {
      for (const rawRow of rows) {
        const result = await this.processRow(manager, rawRow, sheetName, {
          branchId, courseMap, classMap, staffMap,
        });
        if (result.status === 'created') created.push(result);
        else skipped.push(result);
      }
    }

    return { summary: { total, created: created.length, skipped: skipped.length }, created, skipped };
  });
}
```

**Quy trình xử lý 1 row (`processRow`):**

1. **Validate input tối thiểu**: `Mã học viên`, `Tên học viên`, `Lớp`, `Khóa học` không được rỗng. Nếu thiếu → return `{ status: 'error', reason: 'missing_required_fields' }`.

2. **Check `student.code` đã tồn tại chưa** (trong transaction, dùng `manager.getRepository(StudentEntity).exists({ where: { code: rawRow.code } })`).
   - Nếu tồn tại → return `{ status: 'exists', student: {...thông tin student hiện tại} }`. Không tạo guardian/enrollment/finance.

3. **Check class tồn tại** (`class.code = Lớp` AND `branchId match`).
   - Nếu không tìm thấy → return `{ status: 'class_not_found', classCode: Lớp, classStartDate: Lớp bắt đầu }`.

4. **Map `Khóa học` (5.5 / 3) → `courseId`**: lookup trong `courseMap` theo `level`.
   - Không tìm thấy → return `{ status: 'course_not_found', level: Khóa học }`.

5. **Tạo Student** (gọi `CrmService.create('student', { code, branchId, name, birthDate, status: 'active', enrollmentDate: Ngày nhập học })`).
   - `birthDate` parse từ `Năm sinh`: nếu là date serial Excel → `new Date(...)`, nếu là năm (4 chữ số) → `YYYY-01-01`, set `birthDateEstimated: true`.
   - Lưu ý: `student.code` là UNIQUE — nếu tới bước này mà vẫn fail do race condition thì catch `ConflictException` và return `status: 'exists'`.

6. **Tạo Guardian(s)** (gọi `CrmService.create('studentGuardian', ...)`):
   - Nếu có `SĐT ba` → tạo `{ studentId, name: 'Bố', phone, relationship: 'father', isPrimary: true }`.
   - Nếu có `SĐT mẹ` → tạo `{ studentId, name: 'Mẹ', phone, relationship: 'mother', isPrimary: !hasFather }`.
   - Wrap trong try/catch — lỗi guardian không fail toàn bộ (vẫn tạo enrollment/finance).

7. **Tạo Enrollment** (gọi `CrmService.create('enrollment', { studentId, classId, enrolledAt: Ngày nhập học, endedAt: Ngày kết thúc, status: 'active', isCurrent: true })`).

8. **Tạo Finance Transaction** (gọi `CrmService.create('financeTransaction', { code: auto-gen, studentId, classId, branchId, tuitionFee: Tổng học phí, status, dueDate: Ngày đóng học phí, collectorId: staffMap[Sales]?.id })`):
   - `Tổng học phí`: strip dấu phẩy `"3,500,000"` → 3500000, parse sang bigint.
   - `status`: dựa trên `Đã đóng` vs `Tổng học phí`:
     - `Đã đóng >= Tổng` → `paid`
     - `Đã đóng > 0 && < Tổng` → `partial`
     - `Đã đóng = 0` → `debt`
   - `dueDate` = `Ngày đóng học phí` (nếu rỗng → `enrolledAt`).
   - `collectorId`: nếu không tìm thấy `Sales` trong staffMap → `null`.
   - `CrmService.create` sẽ tự động recalc `paidAmount`/`debtAmount`/`status` (xem `recalculateFinance` ở `crm.service.ts:443-505`). Sau khi `paidAmount` ban đầu = 0, status sẽ được set lại dựa trên payments.

9. **Tạo Payment (nếu `Đã đóng > 0`)** (gọi `CrmService.create('payment', { transactionId, amount: Đã đóng, method: 'transfer', paidAt: Ngày đóng học phí, status: 'successful', externalReference: Người CK })`):
   - Method mặc định `transfer` (hầu hết `Người CK` không rỗng).
   - Sau khi tạo payment, `CrmService.create` sẽ tự trigger `recalculateFinance` → cập nhật `paidAmount` và `status` đúng.

10. **Return** `{ status: 'created', studentId, ... }`.

**Các trường hợp skip/error (return ngay, không insert gì):**
- `missing_required_fields` — thiếu field bắt buộc
- `exists` — `student.code` đã có (kèm thông tin student)
- `class_not_found` — không tìm thấy class (kèm `classCode`, `classStartDate`)
- `course_not_found` — không tìm thấy course theo level (kèm `level`)
- `error` — exception khác (kèm `message`)

**Lưu ý về transaction:** Mỗi row phải thất bại độc lập, **không rollback toàn bộ** khi 1 dòng lỗi. Tôi sẽ **KHÔNG dùng `CrmService.create`** (vì nó wrap trong `dataSource.transaction` riêng). Thay vào đó dùng trực tiếp `manager.getRepository(Entity).save()` cho mỗi row, trong `dataSource.transaction` ngoài cùng.

**Tuy nhiên** `CrmService` còn có logic `recalculateFinance` quan trọng cho finance_transaction. Hai lựa chọn:

**(A) — Khuyến nghị**: Vẫn dùng `CrmService.create` cho từng row nhưng catch `ConflictException` riêng. Mỗi row là 1 sub-transaction; nếu row N fail, các row trước đã commit. **Trade-off**: không có atomicity toàn batch (nhưng đây cũng là hành vi mong muốn — skip row lỗi, tiếp tục).

**(B) — Dùng `manager` trực tiếp**: Tự viết `save` cho từng entity, tự gọi `recalculateFinance` cuối mỗi finance transaction. **Phức tạp hơn** nhưng kiểm soát hoàn toàn.

→ Chọn **(A)**. Nếu `CrmService.create` throw `ConflictException` cho finance_transaction khi duplicate, sẽ catch và return `status: 'exists'`. Nếu throw exception khác → `status: 'error'`.

### 3. Excel parser

**`excel-parser.util.ts`**

Sử dụng `xlsx` package (đã cần thêm vào `package.json` — `npm install xlsx`).

Hàm `parseExcel(buffer: Buffer): ParsedSheet[]`:
- Đọc tất cả sheet.
- Mỗi sheet: row 0 = tổng (bỏ), row 1 = header, row 2+ = data.
- Normalize header (`SĐT ba` / `SĐT Ba` / `SĐT mẹ` / `SĐT Mẹ` → `fatherPhone` / `motherPhone`).
- Convert row → `RawRow` object theo header map.
- Skip dòng trống (toàn null).

Helper `excelDateToJSDate(serial: number | string | null)`:
- Nếu number < 3000 → trả về năm dưới dạng date `YYYY-01-01`, set `birthDateEstimated = true`.
- Nếu number >= 3000 → convert Excel serial → JS Date.
- Nếu string `"2014"` → parse thành `2014-01-01`.

Helper `parseAmount(value: string | number | null): number`:
- Strip dấu phẩy, chấm, khoảng trắng.
- Parse sang integer.

### 4. Response DTO

**File:** `src/modules/student-import/dto/import-student.dto.ts`

```typescript
export class ImportSkippedDto {
  @ApiProperty({ description: 'Số thứ tự row trong file (1-based, sau khi bỏ header)' })
  rowNumber!: number;

  @ApiProperty({ description: 'Sheet chứa dòng' })
  sheetName!: string;

  @ApiProperty({
    description: 'Lý do skip',
    enum: ['exists', 'class_not_found', 'course_not_found', 'missing_required_fields', 'error'],
  })
  reason!: 'exists' | 'class_not_found' | 'course_not_found' | 'missing_required_fields' | 'error';

  @ApiProperty({ description: 'Mã học viên trong file' })
  studentCode!: string;

  @ApiProperty({ description: 'Tên học viên trong file', required: false })
  studentName?: string;

  // Các field tuỳ reason
  @ApiProperty({ description: 'Thông tin student hiện tại (khi reason=exists)', required: false })
  existingStudent?: { id: string; code: string; name: string };

  @ApiProperty({ description: 'Class code không tìm thấy (khi reason=class_not_found)', required: false })
  classCode?: string;

  @ApiProperty({ description: 'Course level không tìm thấy (khi reason=course_not_found)', required: false })
  courseLevel?: number | string;

  @ApiProperty({ description: 'Message lỗi (khi reason=error)', required: false })
  message?: string;
}

export class ImportCreatedDto {
  rowNumber!: number;
  sheetName!: string;
  studentId!: string;
  studentCode!: string;
  studentName!: string;
  enrollmentId?: string;
  financeTransactionId?: string;
  paymentId?: string;
}

export class ImportStudentResponseDto {
  @ApiProperty()
  summary!: {
    totalRows: number;
    created: number;
    skipped: number;
  };

  @ApiProperty({ type: [ImportCreatedDto] })
  created!: ImportCreatedDto[];

  @ApiProperty({ type: [ImportSkippedDto] })
  skipped!: ImportSkippedDto[];
}
```

### 5. Module registration

**File:** `src/modules/student-import/student-import.module.ts`
- Import: `TypeOrmModule.forFeature([StudentEntity, StudentGuardianEntity, EnrollmentEntity, FinanceTransactionEntity, PaymentEntity, ClassEntity, CourseEntity, StaffEntity])`, `CrmModule`.
- Providers: `StudentImportService`.
- Export: `StudentImportService`.

**File:** `src/modules/student/student.module.ts` (sửa)
- Thêm `StudentImportModule` vào `imports`.
- Trong `StudentController`:
  - Inject `StudentImportService`.
  - Thêm endpoint `POST /student/import` với `@UseInterceptors(FileInterceptor('file'))`.

**File:** `src/app.module.ts` (sửa)
- Thêm `StudentImportModule` vào `imports`.

## Files cần tạo/sửa

### Tạo mới
1. `src/modules/student-import/student-import.module.ts`
2. `src/modules/student-import/student-import.service.ts`
3. `src/modules/student-import/student-import.controller.ts` *(optional — có thể gắn vào `StudentController` để giữ `/student/import` route)*
4. `src/modules/student-import/excel-parser.util.ts`
5. `src/modules/student-import/dto/import-student.dto.ts`

### Sửa
1. `src/common/interface/jwt-payload.interface.ts` — thêm `branchId?: string`
2. `src/modules/auth/auth.service.ts` — query `staff.branchId` trong `createLoginResponse`, nhúng vào token
3. `src/modules/student/student.module.ts` — import `StudentImportModule`
4. `src/modules/student/student.controller.ts` — thêm endpoint `POST /student/import`
5. `src/app.module.ts` — thêm `StudentImportModule` vào imports
6. `package.json` — thêm dependency `xlsx` (chạy `npm install xlsx`)

## Hàm/service có sẵn dùng lại

- `CrmService.create(resourceName, body, user)` (`src/crm/crm.service.ts:21-35`) — wrap transaction + auto-recalc finance. Cần catch `ConflictException` riêng.
- `CrmService.execute()` (`src/crm/crm.service.ts:534-547`) — dùng nếu muốn transaction riêng cho mỗi row.
- `StudentEntity`, `StudentGuardianEntity`, `EnrollmentEntity`, `FinanceTransactionEntity`, `PaymentEntity` (đã đọc).
- `User decorator` (`src/common/decorator/user.decorator.ts`) — lấy `user.branchId`.
- `Auth guard` (`src/common/guard/auth.guard.ts`) — đã gắn `user` từ JWT.
- `FileInterceptor` từ `@nestjs/platform-express` — handle multipart upload.
- `xlsx` npm package — parse Excel file.

## Verification

1. **Unit test** (optional): mock buffer, gọi `parseExcel`, kiểm tra mapping header + parse số/ngày.
2. **Integration test thủ công:**
   - Tạo DB test với seed `course` (level=5.5 → Flyers, level=3 → Movers), `class` (FF1, FF2, FF5, FF6, Flyers).
   - Login admin có `branchId`.
   - Upload file `New Sales 2026.xlsx` qua Swagger UI / Postman.
   - Verify response: `summary.totalRows ≈ 2950` (tổng dòng data, trừ dòng tổng tiền ở row 0), `skipped` chứa các dòng thiếu class, `created` chứa các dòng thành công.
   - Query DB: `SELECT count(*) FROM student` tăng đúng số `created`.
3. **End-to-end checklist:**
   - [ ] Dòng hợp lệ → tạo student + guardian (2) + enrollment + finance transaction + payment.
   - [ ] Dòng trùng `code` → skip, response có thông tin student.
   - [ ] Dòng có `Lớp` không tồn tại → skip với `class_not_found`.
   - [ ] Dòng `Tổng học phí = "3,500,000"` (string có dấu phẩy) → parse đúng 3500000.
   - [ ] Dòng `Năm sinh = 2014` → `birthDate = 2014-01-01`, `birthDateEstimated = true`.
   - [ ] Dòng `Năm sinh = 43730` (date serial) → `birthDate = 2019-09-21`.
   - [ ] Dòng `Đã đóng = 0` → không tạo payment, finance status = `debt`.
   - [ ] Dòng `Đã đóng = Tổng` → tạo payment, finance status = `paid`.
   - [ ] Dòng `Đã đóng < Tổng` → tạo payment, finance status = `partial`.
   - [ ] Rollback: nếu 1 dòng fail giữa chừng, các dòng trước vẫn được commit.
