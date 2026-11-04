# Shift Report — Phase 1 Implementation

Ngày 04/11/2026. **Foundation source hoàn tất; upgrade/security tests đạt trên fixture cô lập. Chưa đạt gate fresh install nguyên trạng vì migration debt legacy. Chưa sẵn sàng rollout toàn feature.** Dừng ở Phase 1 theo xác nhận của user; không triển khai Phase 2 trở đi.

## Phạm vi đã triển khai

- 3 bảng/entity: shift_report_template (versioned template), shift_report (header/draft), shift_report_revision (immutable submissions và one-time review metadata). JSONB sections, không tạo task/KPI/approval/handover table riêng.
- Một migration mới: AddShiftReportFoundation1793836800000. NOT NULL branch scope; FK RESTRICT; business unique staff/date/shift, published-template partial unique; revision/request uniqueness; positive optimistic counters; state/JSONB/size/hash checks; immutable publication/snapshot và deferred header/revision consistency.
- RLS đăng ký incremental: đúng 4 policies và 2 named branch triggers mỗi bảng, thêm reference rules; không reset registry/backfill dữ liệu CRM. Historical bootstrap chỉ cho defer chính xác 3 bảng feature tương lai khi chưa apply/register, fail closed với missing legacy/partial/applied-missing schema.
- 9 permissions, 2 nhóm Settings; seed idempotent, chỉ link super_admin theo convention. Clone catalog input trước ORM upsert vì TypeORM mutate objects bằng generated IDs/audit fields; không để lần seed thứ hai cập nhật ID của permissions cũ. Không tự grant employee/reviewer roles.
- ShiftReportModule + TypeOrmModule.forFeature + AppModule/CRM_ENTITIES registration. Không thêm CRM_RESOURCES/CRM_ENTITY_MAP entry.
- Theo user xác nhận: BaseEntity chỉ đúng id, created_at, updated_at, created_by, updated_by. BranchScopedEntity extends BaseEntity chứa nullable scope_branch_id. 57 source entity files / 58 entity legacy đổi import/base class, giữ nguyên column/type/nullability/FK và các decorators nghiệp vụ. Ba entity feature dùng strict base riêng để tránh TypeORM inherited-column override làm mất NOT NULL/timestamptz. Không đổi type audit của CRM cũ.

## API và thành phần tái sử dụng

**0 API mới.** DTO, ValidationPipe integration, service/controller/Swagger, owner/department/Leader object policy, draft commands và template publication API bắt đầu Phase 2; submit/review commands Phase 3. Trigger DB hiện chỉ bảo vệ foundation invariants, không thay thế service policy. Global Authentication/Authorization không tạo bản sao; integration test dùng PermissionGuard/Permission hiện có.

Reuse BranchEntity/DepartmentEntity/StaffEntity/UserAccountEntity qua FK, permission/role/role_permission catalog, CrmSeedService, Settings groups và branch_security functions/registries. AuditLog/Notification/KPI adapters chỉ là integration dự kiến ở phase sau, chưa gọi chúng trong Phase 1.

## Verification thực hiện

| Lệnh / kiểm tra | Kết quả | Giới hạn |
|---|---|---|
| npm run build | PASS sau khi tách BranchScopedEntity | Local build, không runtime/deployment |
| npm run test:shift-report và Jest wrapper | 13 integration cases PASS | PostgreSQL/PGlite trong RAM; suite cuối đã kiểm BaseEntity đúng 5 cột và metadata của cả 58 entity cũ |
| npm run test:branch-db | 38 checks PASS | Existing RLS regression trên PGlite, không DB production |
| npm test -- --runInBand | 30/31 suites PASS; 180/182 tests PASS | 2 failures có trước thay đổi tại crm.student-sale.spec.ts: mock repository thiếu roles.findOneBy; không sửa business logic Student Sale để che lỗi test |
| git diff --check | PASS | Kiểm whitespace tracked diff |
| So sánh 57 entity files với HEAD | PASS | Chỉ thay import/base class theo yêu cầu user, không sửa column/relation/domain decorators |

Integration fixture kiểm: tất cả 33 migration sau khi bổ sung baseline table có chủ đích; re-run không pending; đủ 61 protected entities; strict/legacy metadata; seed hai lần và không grant employee; PermissionGuard deny/grant; 4 policies/new table và readiness fail khi mất policy; isolation và cross-branch FK reject; unique business key qua template versions; numeric schemaVersion/JSONB cap; published template bất biến; snapshot UPDATE/DELETE reject; FK parent hard-delete reject; draft→submit→request revision→edit→resubmit→approve; no self-review; root/revision không commit riêng, kể cả resubmission; downgrade refusal khi có data; injected DDL failure rollback; upgrade không đổi staff rows/policies/reference rules cũ.

Test không đọc .env/DB_* và không boot AppModule. Mọi DB mutation chỉ trong database WASM mới; test roles không SUPERUSER/BYPASSRLS để kiểm RLS. Loopback socket cần sandbox allowance. Không có chứng minh production schema/ledger/DB role, parallel contention, HTTP object policy hoặc automatic KPI.

## Fresh replay blocker có sẵn

Pristine migration replay đã được thử và **FAIL** tại EnforceAdminBranchScope1793491200000: classroom_participant_permission chưa tồn tại. Entity có ở src/modules/live-classroom/classroom-participant-permission.entity.ts nhưng không có CREATE TABLE tương ứng trong migration inventory. Không bỏ qua bảng này ở installer và không thêm bảng thứ tư vào migration feature.

Integration setup assert đúng failure đó, chạy prefix migration, rồi tạo **chỉ bảng legacy này từ entity metadata trong fixture**, tiếp tục toàn ledger. PASS của fixture có baseline repair không phải bằng chứng pristine fresh install PASS. Cần xử lý migration debt này riêng và kiểm schema target trước rollout. Upgrade test giả định baseline schema đủ entity legacy; source không tự áp schema repair lên môi trường nào.

## Migration và phase sau

Chưa chạy migration trên local persistent DB, staging hoặc production; không commit/push/deploy. Runner phải dùng unscoped migration connection và transaction toàn migration. Up fail khi schema/security prerequisites không đúng; không dùng IF NOT EXISTS để nhận một schema feature không rõ nguồn. Down chỉ cho 3 bảng trống, không CASCADE; giữ permission/grants đã cấu hình để tránh thu hồi quyền ngoài ý muốn.

DR-01 có bootstrap fix riêng cho 3 bảng feature; fresh install còn blocker legacy nêu trên. DR-02 đã lưu reviewed_from_version/review_fingerprint và sửa retry contract; handler replay chưa có. DR-04 DB guard lock published template FOR SHARE, service lock ordering vẫn phải hoàn thiện. DR-03 logging privacy cần đóng trước mở endpoint; DR-05 batch queries, DR-06 historic handover projection, DR-07 shift/window identity và DR-08 draft stats còn ở phase tương ứng.

Trước Phase 2: review diff/migration, chốt shift codes/timezone/cross-midnight/backfill policy, department/Leader scope và account CSKH; xác minh target schema/RLS/legacy migration debt. Phase 2 làm templates/manual draft cùng HTTP validation/object permissions; chưa tự bắt đầu. Khi Phase 3 ghi submission/review, phải child mutation trước header trong cùng transaction, dùng cùng submitted_at, và replay trước pending/stale check cho command mới.

## File manifest

### File mới

- [src/common/sql/branch-scoped.entity.ts](../../../src/common/sql/branch-scoped.entity.ts)
- [src/database/branch-security-bootstrap.ts](../../../src/database/branch-security-bootstrap.ts)
- [src/database/branch-security-table.ts](../../../src/database/branch-security-table.ts)
- [src/database/migrations/1793836800000-AddShiftReportFoundation.ts](../../../src/database/migrations/1793836800000-AddShiftReportFoundation.ts)
- [src/database/shift-report-foundation.spec.ts](../../../src/database/shift-report-foundation.spec.ts)
- [test/shift-report-foundation.integration.ts](../../../test/shift-report-foundation.integration.ts)
- [src/modules/shift-report/shift-report-base.entity.ts](../../../src/modules/shift-report/shift-report-base.entity.ts)
- [src/modules/shift-report/shift-report-revision.entity.ts](../../../src/modules/shift-report/shift-report-revision.entity.ts)
- [src/modules/shift-report/shift-report-template.entity.ts](../../../src/modules/shift-report/shift-report-template.entity.ts)
- [src/modules/shift-report/shift-report.entity.ts](../../../src/modules/shift-report/shift-report.entity.ts)
- [src/modules/shift-report/shift-report.enum.ts](../../../src/modules/shift-report/shift-report.enum.ts)
- [src/modules/shift-report/shift-report.module.ts](../../../src/modules/shift-report/shift-report.module.ts)
- [src/modules/shift-report/shift-report.permissions.ts](../../../src/modules/shift-report/shift-report.permissions.ts)

### File tích hợp/chỉnh sửa

- [package.json](../../../package.json)
- [src/app.module.ts](../../../src/app.module.ts)
- [src/common/sql/base.entity.ts](../../../src/common/sql/base.entity.ts)
- [src/modules/entities.ts](../../../src/modules/entities.ts)
- [src/crm/crm-seed.service.ts](../../../src/crm/crm-seed.service.ts)
- [src/modules/system-settings/system-settings.service.ts](../../../src/modules/system-settings/system-settings.service.ts)
- [src/crm/crm.schema.spec.ts](../../../src/crm/crm.schema.spec.ts)
- [src/crm/crm.resources.spec.ts](../../../src/crm/crm.resources.spec.ts)
- [src/crm/crm.service.spec.ts](../../../src/crm/crm.service.spec.ts)
- [src/database/branch-security.ts](../../../src/database/branch-security.ts)

### Entity files đổi lớp scope theo xác nhận của user

- [src/modules/attendance-record/attendance-record.entity.ts](../../../src/modules/attendance-record/attendance-record.entity.ts)
- [src/modules/audit-log/audit-log.entity.ts](../../../src/modules/audit-log/audit-log.entity.ts)
- [src/modules/auth-session/auth-session.entity.ts](../../../src/modules/auth-session/auth-session.entity.ts)
- [src/modules/branch/branch.entity.ts](../../../src/modules/branch/branch.entity.ts)
- [src/modules/candidate-appointment/candidate-appointment.entity.ts](../../../src/modules/candidate-appointment/candidate-appointment.entity.ts)
- [src/modules/class-document/class-document.entity.ts](../../../src/modules/class-document/class-document.entity.ts)
- [src/modules/class-room/class-room.entity.ts](../../../src/modules/class-room/class-room.entity.ts)
- [src/modules/class-staff/class-staff.entity.ts](../../../src/modules/class-staff/class-staff.entity.ts)
- [src/modules/class-weekly-schedule/class-weekly-schedule.entity.ts](../../../src/modules/class-weekly-schedule/class-weekly-schedule.entity.ts)
- [src/modules/class/class.entity.ts](../../../src/modules/class/class.entity.ts)
- [src/modules/course/course.entity.ts](../../../src/modules/course/course.entity.ts)
- [src/modules/debt-schedule/debt-schedule.entity.ts](../../../src/modules/debt-schedule/debt-schedule.entity.ts)
- [src/modules/department/department.entity.ts](../../../src/modules/department/department.entity.ts)
- [src/modules/document/document.entity.ts](../../../src/modules/document/document.entity.ts)
- [src/modules/enrollment/enrollment.entity.ts](../../../src/modules/enrollment/enrollment.entity.ts)
- [src/modules/file-object/file-object.entity.ts](../../../src/modules/file-object/file-object.entity.ts)
- [src/modules/finance-transaction/finance-transaction.entity.ts](../../../src/modules/finance-transaction/finance-transaction.entity.ts)
- [src/modules/homework-submission/homework-submission.entity.ts](../../../src/modules/homework-submission/homework-submission.entity.ts)
- [src/modules/homework/homework.entity.ts](../../../src/modules/homework/homework.entity.ts)
- [src/modules/lesson-library/lesson-library.entity.ts](../../../src/modules/lesson-library/lesson-library.entity.ts)
- [src/modules/live-classroom/classroom-participant-permission.entity.ts](../../../src/modules/live-classroom/classroom-participant-permission.entity.ts)
- [src/modules/livekit/livekit-participant-session.entity.ts](../../../src/modules/livekit/livekit-participant-session.entity.ts)
- [src/modules/livekit/livekit-recording.entity.ts](../../../src/modules/livekit/livekit-recording.entity.ts)
- [src/modules/livekit/livekit-session.entity.ts](../../../src/modules/livekit/livekit-session.entity.ts)
- [src/modules/manual-discount/manual-discount.entity.ts](../../../src/modules/manual-discount/manual-discount.entity.ts)
- [src/modules/message-channel/message-channel.entity.ts](../../../src/modules/message-channel/message-channel.entity.ts)
- [src/modules/message-job/message-job.entity.ts](../../../src/modules/message-job/message-job.entity.ts)
- [src/modules/message-recipient/message-recipient.entity.ts](../../../src/modules/message-recipient/message-recipient.entity.ts)
- [src/modules/notification/notification.entity.ts](../../../src/modules/notification/notification.entity.ts)
- [src/modules/payment/payment.entity.ts](../../../src/modules/payment/payment.entity.ts)
- [src/modules/permission/permission.entity.ts](../../../src/modules/permission/permission.entity.ts)
- [src/modules/portal/portal-record.entity.ts](../../../src/modules/portal/portal-record.entity.ts)
- [src/modules/position/position.entity.ts](../../../src/modules/position/position.entity.ts)
- [src/modules/promotion/promotion.entity.ts](../../../src/modules/promotion/promotion.entity.ts)
- [src/modules/qr-payment/qr-payment.entity.ts](../../../src/modules/qr-payment/qr-payment.entity.ts)
- [src/modules/receipt/receipt.entity.ts](../../../src/modules/receipt/receipt.entity.ts)
- [src/modules/refund/refund.entity.ts](../../../src/modules/refund/refund.entity.ts)
- [src/modules/role-permission/role-permission.entity.ts](../../../src/modules/role-permission/role-permission.entity.ts)
- [src/modules/role/role.entity.ts](../../../src/modules/role/role.entity.ts)
- [src/modules/room/room.entity.ts](../../../src/modules/room/room.entity.ts)
- [src/modules/schedule/schedule.entity.ts](../../../src/modules/schedule/schedule.entity.ts)
- [src/modules/scholarship/scholarship.entity.ts](../../../src/modules/scholarship/scholarship.entity.ts)
- [src/modules/score/score.entity.ts](../../../src/modules/score/score.entity.ts)
- [src/modules/specialty/specialty.entity.ts](../../../src/modules/specialty/specialty.entity.ts)
- [src/modules/staff-certificate/staff-certificate.entity.ts](../../../src/modules/staff-certificate/staff-certificate.entity.ts)
- [src/modules/staff/staff.entity.ts](../../../src/modules/staff/staff.entity.ts)
- [src/modules/student-certificate/student-certificate.entity.ts](../../../src/modules/student-certificate/student-certificate.entity.ts)
- [src/modules/student-guardian/student-guardian.entity.ts](../../../src/modules/student-guardian/student-guardian.entity.ts)
- [src/modules/student-status-history/student-status-history.entity.ts](../../../src/modules/student-status-history/student-status-history.entity.ts)
- [src/modules/student/student.entity.ts](../../../src/modules/student/student.entity.ts)
- [src/modules/transaction-promotion/transaction-promotion.entity.ts](../../../src/modules/transaction-promotion/transaction-promotion.entity.ts)
- [src/modules/transaction-scholarship/transaction-scholarship.entity.ts](../../../src/modules/transaction-scholarship/transaction-scholarship.entity.ts)
- [src/modules/transaction-voucher/transaction-voucher.entity.ts](../../../src/modules/transaction-voucher/transaction-voucher.entity.ts)
- [src/modules/user-account/user-account.entity.ts](../../../src/modules/user-account/user-account.entity.ts)
- [src/modules/user-role/user-role.entity.ts](../../../src/modules/user-role/user-role.entity.ts)
- [src/modules/voucher/voucher.entity.ts](../../../src/modules/voucher/voucher.entity.ts)
- [src/modules/workspace/workspace-record.entity.ts](../../../src/modules/workspace/workspace-record.entity.ts)

### Tài liệu cập nhật

DATABASE_DESIGN, BACKEND_DESIGN, API_CONTRACT, IMPLEMENTATION_PLAN, DESIGN_REVIEW và báo cáo này trong docs/features/shift-report; System Overview, Architecture, Database Schema, Module Inventory, Authorization, Reusability Map và Verification trong docs/system. Những thay đổi root README/ERD/common_overview cùng các tài liệu có sẵn trước lượt implementation được giữ nguyên, không gán là code changes Phase 1.
