# Shift Report — API Contract đề xuất

**Chưa có endpoint nào trong tài liệu này được triển khai.** Ngày: 04/11/2026. Prefix singular kebab-case theo controller convention dự án; không tự thêm `/api/v1` khi [main.ts](../../../src/main.ts) không có global prefix. Nguồn đối chiếu: [API inventory](../../system/API_INVENTORY.md), [DTO catalog](../../system/DTO_CATALOG.md), [PermissionGuard](../../../src/crm/permission.guard.ts), [Pagination DTO](../../../src/common/dto/pagination.dto.ts).

> Phase 1 đã có foundation schema/permissions, **0 endpoint dưới đây được triển khai**. DTO/controller/Swagger bắt đầu Phase 2 theo xác nhận phạm vi.

## 1. Quy ước chung

- JWT Bearer bắt buộc, account staff active, global AuthGuard/PermissionGuard + feature object policy. `@ApiBearerAuth` chỉ mô tả Swagger.
- Mọi route nhận `branchId?: UUID` trong query: non-super chỉ được trùng branch hiện tại; SUPER_ADMIN **bắt buộc** chỉ rõ branchId. Không nhận ownerUserId/ownerStaffId/departmentId của report trong body create/patch.
- `page` default1, `size` default10, min1/max100. Sort cố định hoặc allowlist; không nhận table/SQL/where/expression tự do.
- Date-only: YYYY-MM-DD, parse calendar hợp lệ, timezone server policy. Datetime: ISO-8601 có timezone; không mặc định chuỗi không offset là UTC.
- UUID params dùng ParseUUIDPipe; body/query DTO dùng class-validator/class-transformer, nested ValidateNested/Type, whitelist/forbidNonWhitelisted. Validation chi tiết theo mục 3–8.
- `version` report là optimistic counter; `revisionNo` là lần gửi; `template.version` là version definition; `template.lockVersion` là optimistic counter sửa draft template. Không dùng lẫn nhau.
- Các GET source/reference/preview chỉ đọc, không audit write hoặc phát mutation event. Command submit/review replay không tạo thêm side effect.
- Numeric KPI/target/rating nhận canonical decimal string: tối đa18 chữ số phần nguyên và tối đa2 chữ số thập phân theo scale; không exponent/NaN/Infinity hoặc số âm. integer/count/VND dùng scale0, percent nằm0..100; rubric rating còn bị giới hạn maxScore. Không coercion JSON number lớn đã mất precision thành string.

Envelope thành công dùng [SuccessResponseInterceptor](../../../src/common/interceptors/success-response.interceptor.ts):

```json
{
  "success": true,
  "message": "Thành công",
  "data": {
    "page": 1,
    "size": 10,
    "total": 1,
    "data": []
  }
}
```

Đây là ví dụ list envelope; item thực tế tùy endpoint. Detail/command nằm trực tiếp trong outer `data`, không bọc thêm success trong service. Error giữ [AllExceptionsFilter](../../../src/common/filter/all-exceptions.filter.ts): statusCode/message/error/timestamp/path/method. Mã nghiệp vụ đặt prefix trong `message`, không giả filter hiện đã giữ property `code` tùy ý.

## 2. Endpoint inventory — 19 endpoint mới đề xuất

Mỗi permission ở bảng là coarse gate; scope bổ sung xem BACKEND_DESIGN. Declared static routes options/statistics/handovers/handover-targets phải đứng trước `:id`.

| Method | Route | Request DTO | Response outer data | Permission / scope |
|---|---|---|---|---|
| GET | /shift-report/options | ShiftReportOptionsQueryDto | actor, availableTemplateOptions page, metricCapabilities, submissionRules | shiftReport.read; own context, không PII/full branch snapshot |
| POST | /shift-report | CreateShiftReportDto | ShiftReportDetailDto | shiftReport.create; chỉ self; 201 |
| GET | /shift-report | GetShiftReportDto | PaginationResponseDto<ShiftReportSummaryDto> | shiftReport.read; own/department/branch |
| GET | /shift-report/statistics | ShiftReportStatisticsQueryDto | ShiftReportStatisticsResponseDto | shiftReport.read + requested scope; không tính nhiều revision |
| GET | /shift-report/handovers | ShiftReportHandoverQueryDto | PaginationResponseDto<ShiftReportHandoverItemDto> | shiftReport.read; recipient projection, không full parent access |
| GET | /shift-report/handover-targets | ShiftReportTargetQueryDto | PaginationResponseDto<ShiftReportTargetDto> | shiftReport.read; staff/department active cùng branch, field tối thiểu |
| GET | /shift-report/:id | BranchQueryDto | ShiftReportDetailDto | shiftReport.read + parent scope |
| PATCH | /shift-report/:id | UpdateShiftReportDraftDto | ShiftReportDetailDto | shiftReport.update + owner; 200 |
| GET | /shift-report/:id/kpi-preview | BranchQueryDto | ShiftReportKpiPreviewDto | shiftReport.read + owner, editable state; không lưu số |
| POST | /shift-report/:id/submit | SubmitShiftReportDto | ShiftReportSubmitResponseDto | shiftReport.submit + owner; 200 |
| GET | /shift-report/:id/revisions | PaginationRequestDto + BranchQueryDto | PaginationResponseDto<ShiftReportRevisionSummaryDto> | shiftReport.read + parent scope |
| GET | /shift-report/:id/revisions/:revisionId | BranchQueryDto | ShiftReportRevisionDto | shiftReport.read; revision đúng parent |
| POST | /shift-report/:id/revisions/:revisionId/review | ReviewShiftReportDto | ShiftReportReviewResponseDto | shiftReport.review + department policy/admin + no self; 200 |
| GET | /shift-report-template | GetShiftReportTemplateDto | PaginationResponseDto<ShiftReportTemplateSummaryDto> | shiftReportTemplate.read; available hoặc manage scope |
| POST | /shift-report-template | CreateShiftReportTemplateDto | ShiftReportTemplateDto | shiftReportTemplate.manage + department/branch; 201 |
| GET | /shift-report-template/:id | BranchQueryDto | ShiftReportTemplateDto | shiftReportTemplate.read; draft chỉ manager; published/retired đúng scope |
| PATCH | /shift-report-template/:id | UpdateShiftReportTemplateDto | ShiftReportTemplateDto | shiftReportTemplate.manage; chỉ draft |
| POST | /shift-report-template/:id/publish | TemplateCommandDto | ShiftReportTemplateDto | shiftReportTemplate.manage + scope; 200 |
| POST | /shift-report-template/:id/retire | TemplateCommandDto | ShiftReportTemplateDto | shiftReportTemplate.manage + scope; 200 |

Không thêm report DELETE, generic status PATCH, refresh frozen KPI, update revision hoặc approval CRUD. Notification read API hiện hữu tiếp tục được dùng: [WorkspaceController](../../../src/modules/workspace/workspace.controller.ts). Không thêm route customer/employee/department CRUD trùng.

## 3. Query DTOs

| DTO | Fields / validation |
|---|---|
| BranchQueryDto | branchId optional UUID; điều kiện SUPER_ADMIN bắt buộc do service validate |
| ShiftReportOptionsQueryDto | BranchQuery + page/size; template choices chỉ published thuộc current department; capabilities không trả raw SQL |
| GetShiftReportDto | PaginationRequestDto + BranchQuery; scope own(default)/department/branch; dateFrom/dateTo optional inclusive local workDate; tối đa366 ngày, default tháng hiện tại; shiftCode optional regex; staffId/departmentId/templateId optional UUID; status optional allowlist |
| ShiftReportStatisticsQueryDto | Như GetShiftReport nhưng dateFrom/dateTo required, 1–366 ngày; groupBy unique enum array ≤4 từ workDate/shiftCode/staffId/departmentId/templateCode/templateVersion; metricKeys unique array ≤20; default status approved; limit nhóm ≤1000, vượt trả422, không truncate âm thầm |
| ShiftReportHandoverQueryDto | Pagination + BranchQuery; targetDateFrom/To default hôm nay→7 ngày tới, tối đa31 ngày; shiftCode optional; chỉ inbox current actor, không nhận recipientStaffId tùy ý |
| ShiftReportTargetQueryDto | Pagination + BranchQuery; kind staff/department; q optional string max100; departmentId optional UUID khi chọn staff; không trả phone/email |
| GetShiftReportTemplateDto | Pagination + BranchQuery; scope available(default)/manage; departmentId optional theo quyền; code optional; status optional allowlist; available chỉ published của current department; manage cần manage permission |

`scope=department` yêu cầu readDepartment (non-admin), `scope=branch` yêu cầu readBranch. Filter staff/department không hợp quyền bị403, không làm query mở scope. Query `status=draft` chỉ own; reviewer không nhìn draft của người khác dù là ADMIN. SUPER_ADMIN đọc theo từng branch, không có endpoint v1 tải mọi branch một lần.

## 4. Create/update draft

CreateShiftReportDto:

```json
{
  "templateId": "11111111-1111-4111-8111-111111111111",
  "workDate": "2026-11-04",
  "shiftCode": "AM",
  "draft": {
    "schemaVersion": 1,
    "tasks": [],
    "kpiInputs": [],
    "followUps": [],
    "handovers": [],
    "nextShiftPlan": { "targetWorkDate": "2026-11-04", "targetShiftCode": "PM", "items": [] },
    "selfAssessment": { "ratings": [], "note": "" },
    "notes": ""
  }
}
```

Ví dụ AM/PM chỉ là minh họa; server lấy giờ/ca từ template đã publish, không seed lịch làm việc từ ví dụ. `draft` optional lúc create; server tạo empty structural draft nếu bỏ. Template phải published/đúng branch và department subject; workDate hiện tại/backfill trong template; identity/period/status/version do server đặt.

UpdateShiftReportDraftDto: `{expectedVersion: integer>=1, draft: ShiftReportDraftDto, workDate?: date, shiftCode?: string}`. Replace toàn bộ draft object; omitted array trong draft được normalize thành [] theo schema, không merge theo index. workDate/shiftCode chỉ đổi khi submissionNo=0; department/owner/template immutable. Client gửi period/status/snapshot/rawAuto fields bị400.

### Draft nested DTOs

| DTO | Fields | Bounds / submit rule |
|---|---|---|
| ShiftReportDraftDto | schemaVersion=1; tasks[], kpiInputs[], followUps[], handovers[], nextShiftPlan?, selfAssessment?, notes | Arrays có thể bỏ lúc draft và normalize []; hai object optional bỏ hẳn khi chưa lập; object ≤64 KiB UTF-8; notes≤4000; nested keys whitelist |
| ShiftReportTaskDto | id UUID; title; plannedResult?; actualResult?; status planned/completed/partial/not_done; reason? | ≤100 tasks; title≤300, result/reason≤2000; task có trong submit không để planned; partial/not_done cần reason |
| ShiftReportKpiInputDto | key; selection manual/auto; value? decimal string; reason? | ≤50 unique keys; key theo template; value không phải JSON number; AUTO không được nhận value; manual override/fallback reason≤2000 và nonblank |
| ShiftReportFollowUpDto | id UUID; subject student/manual; reason; nextAction; dueAt; priority low/normal/high | ≤100; reason/action≤2000; datetime hợp lệ; deadline cũ quá hạn vẫn được lưu và đánh dấu overdue, không đổi sang ngày hiện tại âm thầm |
| ShiftReportStudentSubjectDto | kind=student, studentId UUID, guardianId? UUID | Validate original CRM access và guardian thuộc student; không cho client set frozen displayName |
| ShiftReportManualSubjectDto | kind=manual, label string | label≤200, không auto-match CRM; không bắt nhập PII không cần thiết |
| ShiftReportHandoverDto | id UUID; title; instructions; target {kind staff/department, id UUID}; targetWorkDate; targetShiftCode; priority; sourceTaskId? | ≤100; title≤300/instructions≤2000; target active/cùng branch, staff phải có account active + shiftReport.read; sourceTaskId thuộc tasks hiện tại; target window sau ca này và ≤30 ngày; ca phải tồn tại trong published target-department template |
| ShiftReportNextShiftPlanDto | targetWorkDate; targetShiftCode; items[] | Tối đa100 item {id UUID,title≤300,expectedResult≤2000,origin?}; target date/shift hợp lệ, sau ca đang báo cáo và ≤30 ngày |
| ShiftReportOriginDto | reportId UUID, revisionId UUID, itemId UUID | Chỉ tham chiếu handover được nhận/parent được phép; không đọc origin bằng ID rồi bỏ scope |
| ShiftReportAssessmentDto | ratings[] {criterionKey, value decimal string}; note? | Key unique theo rubric; 0≤value≤maxScore; note≤2000; summary score do server tính, không nhận client overallScore |

Stable item ID không trùng trong từng collection; ID là identity item trong report, không SQL PK riêng. `subject` và `target` là tagged union, reject các field của loại còn lại thay vì chấp nhận cả studentId+manualLabel hoặc staffId+departmentId.

Draft cho phép title/result/rating chưa đủ nhưng vẫn reject sai type/ID/range/size. Khi submit, các section/field bắt buộc theo template phải đủ, không chỉ `IsOptional`. Reference chưa resolve lúc draft thì không đưa customer display vào response; submit bắt buộc resolve reference thành công.

## 5. KPI preview và hybrid selection

`GET /shift-report/:id/kpi-preview` chỉ owner editable report. Response dự kiến:

```json
{
  "observationAt": "2026-11-04T05:10:00.000Z",
  "period": { "startAt": "2026-11-04T01:00:00.000Z", "endAt": "2026-11-04T05:00:00.000Z" },
  "binding": false,
  "metrics": [
    {
      "key": "crm.students_created.v1",
      "unit": "count",
      "availability": "available",
      "value": "3",
      "semantics": "current_rows_filtered_by_creation_window",
      "attribution": "createdByUserId"
    }
  ]
}
```

Trước ca kết thúc, preview chỉ quan sát dữ liệu đến observationAt, response có `partialWindow=true`; không gợi ý số final. `availability` là available/unsupported/unavailable; available value có thể "0", còn unsupported/unavailable dùng null và reason code. Không trả query/password/source profile. Runtime SQL failure trả503 và rollback read transaction, không biến exception thành empty count.

Manual/HYBRID input ví dụ:

```json
{
  "key": "calls_made",
  "selection": "manual",
  "value": "12",
  "reason": "Nguồn cuộc gọi chưa có trong CRM"
}
```

Selection manual với metric HYBRID chỉ hợp lệ khi template cho phép. Nếu auto quan sát được, rawAuto vẫn được giữ tách với manual/effective. Source unavailable có explicit fallback reason; không nhập auto+manual rồi cộng. SQL error làm transaction abort thì phải rollback/503, không tiếp tục lưu fallback trong transaction đã aborted; source unsupported phải được phân loại trước/ở capability result an toàn. Client không được upload một preview cũ làm authoritative automatic observation.

## 6. Submit/review DTO và retry contract

SubmitShiftReportDto:

```json
{
  "expectedVersion": 4,
  "submitRequestId": "44444444-4444-4444-8444-444444444444"
}
```

Không có snapshot/KPI values trong submit body; các input nằm draft đã lưu. First success data gồm `report` (header/version/status), `revision` (id/revisionNo/snapshotHash/submittedAt và frozen snapshot), `replayed:false`, `warnings:[]`. Retry cùng requestId/parent/actor/expectedVersion đã thành công trả cùng revision, `replayed:true`; không recalc auto. Nếu report đã được review trong lúc retry, report header phản ánh current state nhưng revision được replay là revision gốc, không tạo snapshot mới.

ReviewShiftReportDto:

```json
{
  "expectedVersion": 5,
  "reviewRequestId": "55555555-5555-4555-8555-555555555555",
  "decision": "changes_requested",
  "comment": "Bổ sung kết quả công việc còn dang dở và người nhận bàn giao.",
  "assessment": { "ratings": [], "note": "" }
}
```

`decision=approved|changes_requested`, comment max4000, bắt buộc trim/nonblank khi yêu cầu sửa. Assessment optional hoặc required theo template review rubric. Review service check current authorization/scope và no self trước replay; sau đó match key/revision/actor/reviewedFromVersion/reviewFingerprint đã lưu. Cùng key khác actor/decision/comment/assessment/expectedVersion là409. Chỉ command mới chưa replay mới cần current pending revision và expectedVersion hiện tại. First/replay đều200, data gồm report header, revision decision và replayed flag. Không cho generic `PATCH status` thay command.

Detail/revisions chỉ trả DTO projection; không trả raw TypeORM relations/user account. Owner detail có `draft`, `canEdit` và lastSubmission. Non-owner detail **không có property draft**, chỉ header/lastSubmission/review/capabilities. Revision list chỉ metadata, detail mới có full snapshot; pagination không trả tất cả submission payload cùng lúc.

## 7. Template DTO và publication

CreateShiftReportTemplateDto: `{departmentId: UUID, code: uppercase identifier≤64, name:string≤200, definition:ShiftReportTemplateDefinitionDto}`. `version` server allocate dưới department lock; same branch/dept/code tạo row version mới, không overwrite published. Query branchId theo common rule.

UpdateShiftReportTemplateDto: `{expectedLockVersion:int>=1, name?:string, definition?:...}`; phải có ít nhất một thay đổi. Chỉ draft; không sửa code/department/version. `TemplateCommandDto={expectedLockVersion:int>=1}` cho publish/retire. Repeated command sau success có stale version trả409; client GET lại, không giả command đã fail rồi tạo template mới. Không cần command-key table cho template lifecycle đơn giản này.

`ShiftReportTemplateDefinitionDto`:

| Field | Schema / validation |
|---|---|
| schemaVersion | literal1 |
| timezone | V1 literal Asia/Ho_Chi_Minh; không client override bằng offset tùy ý |
| shifts | Array1..10, code unique regex `^[A-Z][A-Z0-9_]{0,31}$`; label≤100; startLocal/endLocal HH:mm; endDayOffset 0/1; duration (0,24h]; không overlapping slots trong cùng định nghĩa, kể cả ca qua nửa đêm |
| sections | Booleans/required flags cho tasks/followUps/handovers/nextShiftPlan/selfAssessment; không chấp nhận executable validation expressions |
| kpis | Array0..50, key unique; label≤200; unit=count/VND/percent hoặc custom unit allowlist; valueType integer/decimal/money/percent; scale0..2; target decimal string optional; mode MANUAL/AUTO/HYBRID; metricKey/version allowlist khi auto/hybrid; semanticVersion≥1; aggregation sum/average/none theo unit; manualOverrideAllowed boolean |
| selfAssessmentRubric | required:boolean, criteria[]≤20 {key,label,maxScore}; values finite/canonical; criterion key unique |
| reviewAssessmentRubric | Cùng schema rubric; tách self assessment và reviewer assessment |
| submissionRules | maxBackfillDays int1..30 (đề xuất default7); mustWaitForShiftEnd=true trong v1; payload caps server-owned, không cho tăng từ body |

MANUAL không được có arbitrary SQL/source. AUTO/HYBRID phải dùng deployed metric adapter đúng unit/scale/semantics; publish reject mismatch. Sum chỉ dùng count/money có nghĩa cộng; percent mặc định none, average chỉ dùng khi định nghĩa explicitly là arithmetic mean, không giả weighted achievement. Published definition/name/hash/version frozen; retire chỉ ngăn report mới, không phá draft/report đang pin version đó.

TemplateResponse gồm id/code/version/lockVersion/name/departmentId/status/publishedAt/definitionHash và definition theo view. Available list chỉ summary; template draft chỉ manager view. Version definition được allocate khi tạo row; publish không tăng version của cùng row, chỉ tăng lockVersion. Report unique và lịch ca đã pin không đổi.

## 8. Statistics và handover response

Statistics data:

```json
{
  "scope": { "kind": "department", "branchId": "66666666-6666-4666-8666-666666666666" },
  "period": { "dateFrom": "2026-11-01", "dateTo": "2026-11-04" },
  "statusFilter": "approved",
  "reportsCount": 4,
  "groups": [],
  "metricTotals": [
    {
      "key": "calls_made",
      "unit": "count",
      "metricDefinitionHash": "server-computed-semantic-hash",
      "value": "36",
      "targetTotal": "40",
      "sampleCount": 4,
      "unavailableCount": 0,
      "achievementPercent": "90.00"
    }
  ]
}
```

Hash trong ví dụ là placeholder mô tả, không giá trị SHA thực. Totals không gộp metric khác semantic hash/unit; optional unavailable/null không biến thành0. `reportsCount` là report trong authorized dataset, không phải employee count hay compliance rate. Không báo missing reports khi chưa có roster. Danh sách group vượt limit trả422 với yêu cầu thu hẹp filter.

Handover item DTO: `{reportId,revisionId,revisionNo,itemId,sender:{staffId,displayName},target,title,instructions,priority,targetWorkDate,targetShiftCode,reviewStatus,submittedAt}`. Không có report draft/KPI/followUp/selfAssessment. Origin reference chỉ cấp quyền trên item đã được nhận; không cho recipient dùng revision detail endpoint xem full report nếu không có parent read scope. Khi resubmit, inbox dùng latest revision; revisionId/itemId giữ để nhận diện bản cũ đã superseded. Chưa có endpoint ack/complete v1.

## 9. Lỗi và state machine contract

| HTTP | Prefix message đề xuất | Trường hợp |
|---|---|---|
| 400 | SHIFT_REPORT_INVALID_INPUT | UUID/type/calendar/payload size/nested field sai hoặc forbidden server-owned field |
| 401 | Theo AuthGuard hiện hữu | Thiếu/sai JWT, account/tokenVersion hết hiệu lực |
| 403 | SHIFT_REPORT_FORBIDDEN | Permission/scope không có, nonstaff, query branch khác, no-self-review |
| 404 | SHIFT_REPORT_NOT_FOUND | Parent/revision/template ngoài visible scope hoặc không tồn tại |
| 409 | SHIFT_REPORT_EXISTS | Unique employee/day/shift; client GET own list để tìm report đã tạo, không thêm field mới vào global error envelope |
| 409 | SHIFT_REPORT_VERSION_CONFLICT | expectedVersion/expectedLockVersion stale |
| 409 | SHIFT_REPORT_STATE_CONFLICT | Sửa submitted/approved, duyệt revision cũ/đã quyết định, rekey sau submission |
| 409 | SHIFT_REPORT_COMMAND_KEY_CONFLICT | Key đã dùng với input/actor/revision khác |
| 422 | SHIFT_REPORT_INCOMPLETE | Submit thiếu section/KPI/assessment bắt buộc, không đủ reason |
| 422 | SHIFT_REPORT_DEPARTMENT_REQUIRED | Staff chưa gắn department accessible |
| 422 | SHIFT_REPORT_REFERENCE_INVALID | Customer/guardian/recipient không hợp quyền hoặc branch, không tiết lộ tồn tại cross-branch |
| 422 | SHIFT_REPORT_TIME_WINDOW_INVALID | Chưa hết ca, workDate/target quá hạn/không hợp lệ |
| 422 | SHIFT_REPORT_TEMPLATE_INVALID | Definition/metric/shift không hợp lệ hoặc template không published khi create |
| 422 | SHIFT_REPORT_STATISTICS_TOO_WIDE | Range/group cardinality vượt giới hạn; không truncate âm thầm |
| 503 | SHIFT_REPORT_SOURCE_UNAVAILABLE | Automatic source query không thực hiện được; rollback toàn command, không fake zero |

409 example theo existing filter:

```json
{
  "statusCode": 409,
  "message": "SHIFT_REPORT_VERSION_CONFLICT: Báo cáo đã thay đổi. Tải lại trước khi lưu.",
  "error": "Conflict",
  "timestamp": "2026-11-04T05:30:00.000Z",
  "path": "/shift-report/22222222-2222-4222-8222-222222222222",
  "method": "PATCH"
}
```

Không thay global response/filter chỉ để thêm feature error object. Không đưa token/password/SQL vào examples hoặc snapshot. Tất cả API mới cần contract tests đối chiếu existing global interceptors khi triển khai; task thiết kế không chạy live API.
