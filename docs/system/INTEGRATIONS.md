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
