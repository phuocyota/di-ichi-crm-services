# Infrastructure và integrations

Ngày phân tích: 04/11/2026. **Tất cả trạng thái dưới đây là cấu hình/implementation source; chưa xác minh dịch vụ đang chạy.**

## Inventory

| Integration | Mục đích / owner | Dependency và cấu hình | Hành vi / reuse |
|---|---|---|---|
| PostgreSQL + TypeORM | Persistence toàn hệ thống | typeorm, pg, @nestjs/typeorm; DB_HOST/PORT/USERNAME/PASSWORD/DATABASE | DataSource chung, synchronize=false; repository/manager/raw SQL; reuse qua branch transaction |
| PostgreSQL RLS | Branch isolation | Migration EnforceAdminBranchScope, branch_security schema | FORCE RLS + policy/trigger; kiểm ready trước scoped work; xem AUTHORIZATION.md |
| PostgreSQL LISTEN/NOTIFY | Resource/progress/classroom change giữa workers | RealtimeEvents, dedicated pg Client | Listener có reconnect/backoff; payload ID/resource, không mang answer data trên progress bus |
| Socket.IO Postgres adapter | Cross-worker broadcast/whiteboard | @socket.io/postgres-adapter; pool max=3/worker | socket_io_attachments chứa payload lớn/binary; dùng cùng database giữa workers |
| Socket.IO gateways | Realtime invalidation, tiến độ, whiteboard | socket.io, @nestjs/websockets/platform-socket.io | 3 namespace; tự kiểm JWT/ownership; không thay API persistence hoặc media |
| LiveKit | Media classroom/token/participant management | livekit-server-sdk; LIVEKIT_* | Server SDK tạo room/token, kiểm signed webhook; reuse LiveKitService, SessionStoreService |
| Zoom Video SDK JWT | Cấp SDK token riêng | jsonwebtoken; ZOOM_VIDEO_SDK_KEY/SECRET | Token signer tồn tại; chưa có class membership authorization trong signer |
| Portal files | Byte upload/download Teacher/Student | fs/promises, FileInterceptor; PORTAL_UPLOAD_DIR | Max 50 MB/request; file_object metadata và permission qua portal scope; không có S3 client |
| Lesson library files | Asset file/link admin chia sẻ | fs/promises; LIBRARY_UPLOAD_DIR | Max 100 MB, allowlist/signature checks, local private files, controlled download |
| Excel import | Parse workbook và tạo học viên/nghiệp vụ liên quan | xlsx; StudentImportService | Controller giới hạn 10 MB; preload lookup; created/skipped report |
| Swagger | OpenAPI docs HTTP | @nestjs/swagger | /swagger; webhook exclude, không bao Socket.IO; source không bảo vệ docs route riêng |
| PM2 | Process supervisor/cluster | ecosystem.config.js | 4 workers, same HTTP/socket port; cấu hình source, không phải process inventory live |
| Nest Logger | Request/response/error logs | sanitizeData, middleware/interceptor/filter | Log body/response sau masking theo field; cần kiểm policy PII/retention khi vận hành |

Nguồn: [DataSource](../../src/database/data-source.ts), [RLS installer](../../src/database/branch-security.ts), [RealtimeEvents](../../src/realtime/realtime-events.service.ts), [PostgresIoAdapter](../../src/realtime/postgres-io.adapter.ts), [LiveKitService](../../src/modules/livekit/livekit.service.ts), [ZoomTokenService](../../src/modules/zoom-token/zoom-token.service.ts), [PortalService](../../src/modules/portal/portal.service.ts), [LessonLibraryService](../../src/modules/lesson-library/lesson-library.service.ts), [package.json](../../package.json).

## Environment variable map

Chỉ liệt kê **tên biến và vai trò**, không ghi giá trị credential. Checkout hiện tại không có `.env`; README nhắc `.env.example` nhưng không thấy file này trong root inventory. `ConfigModule.forRoot({isGlobal:true})` không có validationSchema riêng.

| Nhóm | Biến | Consumer / ý nghĩa |
|---|---|---|
| HTTP | PORT, CORS_ORIGIN | main.ts; port fallback 3000, PM2 khai báo 3004; comma-separated origins cộng danh sách Student/Teacher cố định |
| Process | NODE_ENV | ecosystem.config.js env/env_production; chưa có schema validation tập trung |
| Database | DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD, DB_DATABASE | data-source.ts, dùng chung ORM/listener/adapter; không in giá trị hoặc default credential |
| JWT | JWT_SECRET, JWT_ACCESS_EXPIRES_IN | AuthService/AuthGuard; secret thiếu thì login/verify thất bại, TTL default 30d |
| Portal storage | PORTAL_UPLOAD_DIR | PortalService; fallback uploads/portal |
| Library storage | LIBRARY_UPLOAD_DIR | LessonLibraryService; fallback private-uploads/library |
| LiveKit credentials/URLs | LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_PUBLIC_URL, LIVEKIT_URL | LiveKitService: public URL cho client, internal URL cho server SDK/webhook verify |
| LiveKit timing | LIVEKIT_JOIN_EARLY_MINUTES, LIVEKIT_JOIN_LATE_MINUTES | LiveClassroomService; fallback 0/30 phút |
| LiveKit room | LIVEKIT_ROOM_EMPTY_TIMEOUT_SECONDS, LIVEKIT_ROOM_DEPARTURE_TIMEOUT_SECONDS, LIVEKIT_ROOM_MAX_PARTICIPANTS | LiveClassroomService; fallback 300/300 giây và 100 participant |
| LiveKit token | LIVEKIT_TOKEN_TTL_SECONDS | LiveKitService; fallback 7200 giây |
| Zoom | ZOOM_VIDEO_SDK_KEY, ZOOM_VIDEO_SDK_SECRET | ZoomTokenService; chỉ signer SDK token, không có room orchestration tương đương LiveKit |

Các LIVEKIT timing/room biến được đọc động qua `process.env[name]`, vì vậy tìm kiếm riêng `process.env.KEY` sẽ bỏ sót. [LiveClassroomService](../../src/modules/live-classroom/live-classroom.service.ts), [LiveKitService](../../src/modules/livekit/livekit.service.ts).

## Realtime transport và delivery semantics

HTTP và WS cùng bootstrap từ main.ts. Socket.IO transport path là `/socket.io/`, namespace là `/updates`, `/lesson-progress`, `/classroom`. Namespace không phải đường reverse proxy transport độc lập. README có Nginx example; chưa đọc config Nginx production hoặc kiểm WebSocket Upgrade thực tế.

Resource/progress/classroom business notifications dùng PostgreSQL channels:

| Channel | Payload nghiệp vụ | Consumer |
|---|---|---|
| diichi_resource_changes | resource, branchId, userId optional | UpdatesGateway phát resources:changed vào branch/user room; super-admin room nhận branch update |
| diichi_lesson_progress | planId, ownerId | LessonProgressGateway phát lesson-progress:changed cho teacher đang watch |
| diichi_classroom_changes | event, scheduleId và event data | LiveClassroomGateway phát classroom lifecycle/permission/kick |

`pg_notify` trong transaction chỉ được PostgreSQL deliver sau root COMMIT. Branch mutation có outer transaction; high-frequency answers/visit được loại khỏi broad invalidation. SUPER_ADMIN không có outer branch interceptor: không mở rộng bảo đảm cùng transaction cho mọi system mutation/notification khi chưa xem entry point.

LISTEN/NOTIFY không phải durable message queue/replay log. Mất kết nối có reconnect, availability status cho client; khi reconnect, consumer phải refetch authorized APIs. Mỗi worker nhận DB notification và broadcast `.local` tránh nhân event qua adapter lần nữa. Board/room broadcast dùng PostgresIoAdapter. Không đưa answer payload hoặc bản ghi nhạy cảm vào broad invalidation; gửi ID rồi refetch qua API có scope.

[ResourceChangesInterceptor](../../src/realtime/resource-changes.interceptor.ts), [RealtimeEvents](../../src/realtime/realtime-events.service.ts), [UpdatesGateway](../../src/realtime/updates.gateway.ts), [PostgresIoAdapter](../../src/realtime/postgres-io.adapter.ts).

### Socket event inventory

12 handler `@SubscribeMessage` trong production source, tách khỏi 355 HTTP endpoint.

| Namespace | Inbound event | Kiểm tra / xử lý |
|---|---|---|
| /updates | updates:watch | Authenticate lại, room user/branch lấy từ identity; return ok/ready |
| /lesson-progress | lesson-progress:watch | UUID planId, teacher, ownerId, branch, assignment còn hiệu lực; đổi room theo plan |
| /classroom | classroom:join | scheduleId, current identity và schedule authorization |
| /classroom | classroom:watch | Danh sách scheduleIds, xác minh access từng lịch theo handler |
| /classroom | classroom:raise-hand | Membership/current authorization và raised flag |
| /classroom | board:draw | canWriteBoard |
| /classroom | board:erase | canWriteBoard |
| /classroom | board:pointer | canWriteBoard |
| /classroom | board:clear | canControlBoard |
| /classroom | board:page-change | canControlBoard |
| /classroom | board:snapshot | canControlBoard |
| /classroom | board:snapshot-request | Membership theo handler; yêu cầu snapshot từ peer |

Board payload trong relay giới hạn JSON 750000 ký tự. Không có persistent whiteboard entity được xác minh; snapshot/event không tự là document archive. Xem handler để phân biệt phát cho peer và phát toàn room. Outbound có resources:changed, updates:status, lesson-progress:changed/status, classroom:transport-status/started/ended/permission-changed/participant-kicked/participant-left và các board/participant events từ gateway. [LiveClassroomGateway](../../src/modules/live-classroom/live-classroom.gateway.ts), [LessonProgressGateway](../../src/modules/portal/lesson-progress.gateway.ts), [UpdatesGateway](../../src/realtime/updates.gateway.ts).

PM2 4 workers làm tăng số DB connections: ngoài ORM pool, mỗi worker có dedicated listener và adapter pool max=3. LISTEN cần session connection, không giả định hoạt động qua transaction pooling. README mô tả FE WebSocket transport để tránh sticky polling; chưa kiểm tra toàn bộ frontend/proxy ở lượt này. [README](../../README.md), [ecosystem](../../ecosystem.config.js).

## LiveKit webhook và media

`POST /livekit/webhook` là public đối với JWT HTTP nhưng LiveKitService.receiveWebhook xác thực chữ ký. LiveKitModule raw middleware nhận application/webhook+json, main bật rawBody. Không deserialize/reformat raw bytes trước signature verify.

Event handler hỗ trợ room_started/finished, participant_joined/left/connection_aborted, egress_started/updated/ended. SID/time handling tránh event cũ kết thúc nhầm room mới; DB error không bị nuốt thành success. Session/participant/recording tồn tại trong DB model, nhưng không thấy HTTP flow khởi động recording/egress mới như một capability độc lập; không mô tả “đã có đầy đủ recording management” chỉ vì có tracking entity.

[LiveKitModule](../../src/modules/livekit/livekit.module.ts), [LiveKitController](../../src/modules/livekit/livekit.controller.ts), [WebhookService](../../src/modules/livekit/livekit-webhook.service.ts), [SessionStore](../../src/modules/livekit/livekit-session-store.service.ts), [handoff hiện có](../../FE_LIVEKIT_HANDOFF.md).

## Lifecycle, jobs và các integration chưa có bằng chứng

| Thành phần | Khi chạy | Hành vi source |
|---|---|---|
| CrmSeedService | onApplicationBootstrap | Transaction upsert super_admin, permission codes và role links; có DB write |
| BranchTransactionService | onModuleInit | Patch QueryRunner để propagate transaction context |
| RealtimeEvents | onModuleInit / reconnect timer | LISTEN 3 channels, backoff 1 giây đến 30 giây; shutdown đóng connection/subjects |
| Gateways | socket connect/watch/disconnect và module lifecycle | Authenticate, expiry timers, subscribe/unsubscribe events |
| PostgresIoAdapter | app startup/dispose | Pool adapter, đóng pool khi shutdown |
| schedule-alerts API | Khi có HTTP request | Tính cảnh báo từ lớp/lịch/phân công; không phải cron |
| MessageJob/Channel/Recipient | CRUD request | Chỉ ghi/read status/recipient metadata, chưa có worker gửi tin |

Không tìm thấy integration Redis, Bull/BullMQ/RabbitMQ/Kafka, @nestjs/schedule, SMTP/SMS adapter, payment gateway callback, S3/cloud storage SDK hoặc metrics/tracing/APM exporter được đăng ký trong production composition. Đây là kết quả rà source/backend hiện tại, không khẳng định hạ tầng bên ngoài tổ chức không có các dịch vụ này. In-app notification đã triển khai; gửi email/SMS hoặc tự đối soát QR chưa được chứng minh.

## Deployment và verification boundary

`deploy.sh` có git pull, npm install, build, migration và PM2 startOrReload. Không chạy script này. Không khởi động app vì startup seed có write. Không chạy script verify/cleanup/demo vì tên “verify” không chứng minh read-only. Chưa xác minh Redis/LiveKit/Zoom/DB/file volumes/proxy/PM2 đang hoạt động; chỉ document config và đường gọi source.


## Online Classroom Sprint 1 — vận hành và giới hạn

Tái sử dụng LiveKitService, LiveKitModule, LiveClassroomModule; không thêm module/SDK, Redis hay Egress. Các credential và URL hiện tại không đổi.

Helper duy nhất `online-classroom-flags.ts` đọc động environment. Chỉ `true` bật cờ, thiếu/sai giá trị là OFF: ONLINE_SESSION_LIFECYCLE_ENABLED, ONLINE_KICK_BAN_ENABLED, ONLINE_WEBHOOK_EVENT_LOG_ENABLED, ONLINE_RECONCILE_ENABLED, ONLINE_ATTENDANCE_COMPUTE_ENABLED, ONLINE_ATTENDANCE_AUTO_APPLY, ONLINE_WAITING_ROOM_ENABLED. ONLINE_RECONCILE_DRY_RUN mặc định true. Sprint 1 triển khai lifecycle/ban; các cờ còn lại chuẩn bị cho Sprint 4, không có job đối soát Sprint 4 hoặc attendance computation nào được bật/triển khai ở đây. Riêng lifecycle ON có worker retry cleanup intent đã commit, không phải reconcile. Không bật waiting room trước Sprint 4.

Khi lifecycle và ban đều OFF, legacy join và TTL cấu hình cũ (fallback7200) giữ nguyên. Khi một trong hai cờ ON: TTL=min(cấu hình,900,giây còn lại của join window), host tự start tương thích FE cũ, hỗ trợ chỉ join; finalized là terminal. End/cancellation commit trước deleteRoom. Lifecycle OFF sau ON cho phép legacy host rejoin, reset finalized/reason để không vi phạm CHECK. Ban OFF là soft kick; ON chặn token mới + classroom:join và removeParticipant khi token cũ xuất hiện qua webhook. Gỡ cấm chỉ qua A5/admit bởi teacher trong lớp. Ban không lan sang schedule khác.

Webhook room_started không được mở lại session đã finalized hoặc đổi SID đang hoạt động khi lifecycle ON. Không xóa phòng chỉ vì chưa thấy session. Reservation starting được bỏ qua để CreateRoom hoàn tất; session đã biết nhưng không được phép recreation thì kiểm SID room hiện tại trước khi cleanup. Event SID cũ không ngắt participant trong room mới. Participant bị removed vẫn bị ngắt. Đây là guard tối thiểu cho token reuse Sprint 1; event-id idempotency, xử lý event sai thứ tự và reconcile 60s thuộc Sprint 4. Có cửa sổ bất đồng bộ tới khi webhook đến; chưa chứng minh khả năng chặn token cũ trên LiveKit 1.13.6 thật. Không coi short TTL là revoke token.

Settings lưu crm_workspace_record kind=online-classroom-settings theo JWT branch, serialize PUT bằng lock branch row. Chỉ ảnh hưởng cấu hình tương lai; attendanceAutoApplyEffective đòi cả system flag và branch option, nhưng Sprint 1 không có đường ghi attendance tự động ngay cả khi bật nhầm.

Schedule cancellation đi qua ScheduleOperationsService ResourcePolicy (ScheduleService/BaseService và caller generic), dùng context.manager để cùng transaction với lịch. OnlineClassroomCommitSubscriber quản lý side effects theo QueryRunner và savepoint; rollback không ngắt phòng. pg_notify chỉ phát sau commit và fan-out qua bus hiện có. CRM cancellation chỉ finalize khi có session, không tạo session cho lịch offline; cancellation commit không gọi/chờ LiveKit và không trả503 do cleanup. Marker metadata.cleanupPending được commit cùng nghiệp vụ. Worker lifecycle (30s, tối đa20 session/lượt, idempotent giữa workers) chỉ retry các session finalized có intent; thành công thì clear marker, lỗi giữ intent qua restart. End tường minh vẫn có thể trả503 sau commit và retry được. Không áp dụng lockOnUpdate cho Schedule khi lifecycle OFF.

Trước production vẫn cần IT-01 signed webhook, media hai thiết bị/hai mạng, real token reuse/expiry/room recreation/reconnect, RTC/UDP/TURN/auto_create, load test, security review và rollback rehearsal theo PLAN rev3. Không sửa cấu hình VPS để vượt các gate này. Sprint 2 chỉ bắt đầu sau review Sprint1 và thống nhất contract; mọi cờ vẫn OFF.

### Sprint 1 Remediation — transaction boundaries

Start/Join khi lifecycle hoặc ban ON dùng branch workflow scope, mỗi phase DB chạy BranchTransactionService.run với JWT branch và commit độc lập. Start: commit metadata.launch={state:starting,attempt,at} → ensureRoom ngoài khóa → lock ngắn kiểm attempt/finalized/schedule rồi activate. Start đồng thời trả409 khi lease còn hiệu lực; lease60s cho worker crash, failed attempt retry ngay và nhận lại room đã tạo qua ensureRoom. Activation DB rollback không xóa room theo tên; nếu DB down marker starting còn nguyên cho retry sau lease. API A1 vẫn giữ bốn session status hiện tại. Join đọc → LiveKit ngoài transaction → đọc/kiểm lại SID, trạng thái, ban và ghi participant dưới shared session lock ngắn; không khóa Schedule. SDK timeout5s mỗi request, tắt cloud failover (ensureRoom có tối đa3 transport calls). No recording/egress, no general reconcile.

## Giáo án trong phòng Live

Teacher và Student có tab **Giáo án** ngay trong phòng Live. Player được nhúng vào phòng, giữ camera, audio, chat, bảng và thanh điều khiển đang hoạt động. Chuyển tab không hủy player hoặc câu trả lời đang làm.

Giáo viên phụ trách buổi học chọn giáo án `teacher-plan` của mình, đã gán đúng `classId`, `status=ready`, không phải e-learning. Backend xác thực lại quyền truy cập buổi học, teacher assignment, `scopeBranchId`, owner, class, revision và chỉ số slide trên mỗi lệnh. Giáo án trống, bản nháp, khác lớp/chi nhánh hoặc khác phiên bản đều bị từ chối. Chỉ cập nhật slide trên UI giáo viên khi server xác nhận thành công.

Học viên nhận ID và chỉ số slide, sau đó lấy nội dung bằng `GET /portal/class-lesson-plans/:id`. API enrollment hiện tại tiếp tục quyết định quyền đọc; payload realtime không chứa nội dung giáo án. Học viên không điều khiển slide chung, nhưng được tương tác với câu hỏi/game của mình. Câu trả lời dùng API hiện có `POST /portal/class-lesson-plans/:id/answers` với `{ revision, blockId, values }`.

### Socket contract

Namespace `/classroom`, authentication và branch transaction như các event Live khác.

- Client host → `lesson:present`: `{ scheduleId, data: { planId, revision, slideIndex } }`. `slideIndex` tính từ 0. Server → các client khác trong phòng: `lesson:presentation`, payload `{ scheduleId, classId, userId, data }`. Ack cho host: `{ ok: true, ...payload }`.
- Dừng: gửi `lesson:present` với `{ scheduleId, data: { planId: null } }`. Server phát `lesson:presentation` với `data: null`.
- Học viên vào muộn/reconnect → `lesson:request`: `{ scheduleId }`. Server kiểm tra quyền rồi chuyển yêu cầu cho phòng; host đang mở giáo án phát lại trạng thái đã xác nhận. Ack request: `{ ok: true }`.
- Lệnh không hợp lệ hoặc không có quyền trả `WsException`; UI dùng timeout ack để báo lỗi, không tự đổi slide khi lệnh thất bại.

### Phạm vi trạng thái

Trạng thái trình chiếu nằm trong phiên browser của giáo viên; không tạo bảng hay migration. Host replay trạng thái sau khi kết nối lại và khi học viên yêu cầu. Khi tải lại toàn bộ trang giáo viên, cần chọn lại giáo án. Khi giáo viên mất kết nối, học viên giữ nội dung cuối cùng và nhận cập nhật khi host kết nối lại. Trò chơi, video và câu trả lời chạy riêng trên từng client; chỉ lựa chọn giáo án và slide được đồng bộ, không đồng bộ thao tác game/playback.

Kiểm tra local bằng component tests cho picker, player/quiz thật, slide sync, retry, stop và replay; backend integration dùng database cô lập cho scope/quyền/validation và gateway tests cho relay. Các kiểm tra này không thay thế xác nhận browser và nhiều thiết bị trên môi trường triển khai.
