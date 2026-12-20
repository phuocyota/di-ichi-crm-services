<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Di-Ichi CRM

Ứng dụng cung cấp CRUD cho 50 resource CRM. Mỗi resource có thư mục riêng tại
`src/modules`, gồm entity, DTO, service, controller và module theo
`MODULE_PATTERN.md`. Registry `src/modules/resource-definitions.ts` giữ metadata
resource cho migration và CRUD. `src/crm` chỉ chứa engine CRUD và lifecycle hooks. HTTP input được validate tại
DTO qua global `ValidationPipe`/`class-validator`; các policy/service nghiệp vụ nằm tại module sở hữu
(`class`, `schedule`, `student`, `staff`, `user-account`, `finance-transaction`, ...).
`ResourceOperationsModule` cấu hình engine và đăng ký các policy. Các hook ghi dữ
liệu chạy trong cùng transaction với CRUD; không thêm rule riêng theo resource
vào `CrmService`. Mỗi resource có các endpoint `POST`,
`GET`, `GET /:id`, `PATCH /:id` và `DELETE /:id`; tài liệu OpenAPI nằm tại
`/swagger` khi ứng dụng chạy.

Mọi service kế thừa `BaseService`. Các resource service kế thừa CRUD và chỉ giữ
nghiệp vụ riêng; CrmService là persistence engine chung. Service hạ tầng chưa gắn
repository/resource nhận 501 khi gọi CRUD chưa cấu hình. Không tự tạo endpoint CRUD
cho các service này. Xem `MODULE_PATTERN.md` cho contract và transaction manager.

Toàn bộ trigger nghiệp vụ đã chuyển sang application code. `BranchWriteGuard`
kiểm tra branch/reference; `PortalReferenceSubscriber` kiểm tra owner/file JSON;
`ShiftReportIntegritySubscriber` kiểm tra bất biến, transition và consistency trước
outer commit. Ghi dữ liệu dùng TypeORM có subscriber: báo cáo ca bắt buộc transaction
và load + `save`/`remove`; không dùng raw SQL hoặc `callListeners(false)` cho business
writes. SQL trực tiếp không chạy business guards. RLS và FK/CHECK/UNIQUE vẫn nằm
ở PostgreSQL; trigger nội bộ của foreign key được giữ nguyên.

Migration `ReplaceApplicationTriggers1793923200000` gỡ trigger cũ và cập nhật RLS
readiness. `./deploy.sh` tự dừng workers trước migration này, rồi khởi động code mới;
lần chuyển đổi có maintenance downtime để tránh worker cũ ghi khi DB đã gỡ trigger.
Không có thay đổi nào được áp dụng lên DB production chỉ bằng việc sửa source.

Sao chép `.env.example` thành `.env` và cấu hình PostgreSQL trước khi khởi
động. TypeORM dùng `synchronize: false`; lệnh deploy build ứng dụng, chạy
database migrations rồi reload PM2. Cần sao lưu database trước khi triển khai
thay đổi schema lên production.

Frontend có thể cấu hình danh sách origin được phép gọi API bằng biến
`CORS_ORIGIN` (phân tách bằng dấu phẩy). Khi không cấu hình, môi trường hiện tại
cho phép origin của request để hỗ trợ phát triển cục bộ.

Khi cập nhật metadata ERD trong registry, tái tạo đồng bộ các entity và module:

```bash
npm run generate:crud
```

Role `super_admin` và các permission theo mẫu `resource.action` được tự động
seed khi ứng dụng khởi động.

### System Documentation

Bắt đầu tại [System Overview](docs/system/SYSTEM_OVERVIEW.md): kiến trúc,
65 module, 58 entity, 355 HTTP endpoint, database dictionary, business flows,
authorization, integrations, reuse map và technical debt. Số liệu này được
đối chiếu từ source ngày 04/11/2026; chưa xác minh schema/deployment thực tế.
Phạm vi kiểm chứng chi tiết ở [Verification](docs/system/VERIFICATION.md).

### Deploy API và Socket.IO

Socket.IO là một phần của BE NestJS. `RealtimeModule` đăng ký kênh cập nhật chung,
`PortalModule` đăng ký tiến độ giáo án và `LiveClassroomModule` đăng ký lớp online.
Khi chạy
`dist/main.js`, HTTP API và Socket.IO cùng khởi động trên một server, dùng chung
`PORT` (PM2 hiện cấu hình `3004`). Các namespace là `/updates`, `/lesson-progress`, `/classroom`,
transport endpoint là `/socket.io/` trên cùng domain BE.

Deploy trên server bằng lệnh hiện có:

```bash
npm run deploy
```

Lệnh này pull code, cài dependencies, build BE, chạy migrations rồi reload
`di-ichi-crm-services` theo `ecosystem.config.js`. Gateway và listener nằm trong
cùng build, cùng các PM2 workers; không có process socket hay lệnh deploy socket
riêng. NestJS shutdown hooks đóng socket và listener khi PM2 reload. FE cần được
build/deploy khi có thay đổi code FE; socket server thuộc bản deploy BE.

Các workers chuyển thông báo dữ liệu/tiến độ qua PostgreSQL `LISTEN/NOTIFY`, chỉ
phát sau khi transaction commit. Lớp online, giơ tay và bảng tương tác dùng
`@socket.io/postgres-adapter` để chuyển event giữa các workers; snapshot lớn hơn
giới hạn NOTIFY được chuyển qua bảng `socket_io_attachments`. Migration
`1793750400000-AddSocketClusterAttachments` tạo bảng này trong cùng lệnh deploy.
Mỗi worker mở một connection dành riêng cho listener dữ liệu và một pool tối đa
3 connections cho Socket.IO adapter, dùng cấu hình DB của BE. Khi đặt `REDIS_URL` trong `.env`,
Socket.IO adapter chuyển sang `@socket.io/redis-adapter` (Redis riêng của CRM, xem
`ops/redis/compose.yaml`; không dùng chung `redis-gateway` của LiveKit) và không mở pool
3 connections này nữa; listener dữ liệu vẫn dùng PostgreSQL. Redis không kết nối được lúc
khởi động thì worker dừng thay vì chạy lẫn với workers dùng adapter khác. Nếu dùng connection
pooler ở server, connection listener cần chế độ session hoặc kết nối trực tiếp
PostgreSQL. FE sử dụng WebSocket transport để hoạt động với PM2 cluster mà không
cần sticky session cho HTTP polling. Connection listener và adapter cần dùng
cùng PostgreSQL database trên tất cả workers.

Kênh `/updates` chỉ gửi tên resource thay đổi, sau đó FE tải lại API theo quyền
hiện tại. Danh tính và branch của room lấy từ JWT đã kiểm tra account/tokenVersion;
client không được tự chọn branch. Thay đổi trạng thái đọc thông báo chỉ gửi cho
user đó. Kênh riêng cho đáp án tránh tải lại snapshot cả lớp theo từng câu.

Các màn CRM workspace, khóa/lớp, học viên, thư viện, cài đặt và thông báo; portal
Teacher/Student; danh sách giáo án/e-learning và lịch online đều có listener.
Sau reconnect, FE đăng ký room lại và tải dữ liệu mới. Trong lúc chỉnh form,
một số màn trì hoãn cập nhật đến khi đóng form. Timer đếm giờ bài thi và nhắc
lịch là chức năng theo thời gian, được giữ nguyên. Socket không thay thế API
lưu dữ liệu hoặc cơ chế media LiveKit.

Reverse proxy của domain BE cần chuyển tiếp WebSocket Upgrade tại `/socket.io/`
về cùng upstream API. Ví dụ location trong server block Nginx hiện có:

```nginx
location /socket.io/ {
    proxy_pass http://127.0.0.1:3004;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 75s;
}
```

Ghép location này vào cấu hình proxy đang dùng nếu chưa có; không thay toàn bộ
server block. Frontend lấy domain socket từ origin của `VITE_API_URL`, không
cần cấu hình host hoặc port socket riêng.

### Luồng lịch học online và LiveKit

Giáo vụ tạo lịch bằng `POST /schedule`. Giáo viên lấy lịch cá nhân tại
`GET /teacher/schedules/online`, học sinh dùng `GET /student/schedules/online`.
Giáo viên chính gọi `POST /schedule/:scheduleId/livekit/join` theo điều kiện giờ
tham gia hiện tại; BE tự xác nhận và tạo/tái sử dụng phòng. Không bắt buộc gọi
API teacher-confirmation riêng. Học sinh dùng cùng endpoint join sau khi giáo viên
đã mở phòng; response chứa `data.serverUrl` và `data.token`.

Giáo viên được phân công xem roster tại `GET /schedule/:scheduleId/participants`,
sửa quyền bằng PATCH theo `studentId`, và ngắt kết nối học sinh bằng
`DELETE /schedule/:scheduleId/participants/:identity` (`identity = user-<UUID tài khoản>`).
Kick không cấm học sinh chủ động xin token vào lại. Room/participant đã offline
trả HTTP 200 với `data.removed=false`; lỗi dịch vụ vẫn trả lỗi.

Chi tiết contract, xử lý lỗi và điểm tích hợp hai FE:
[FE_LIVEKIT_HANDOFF.md](FE_LIVEKIT_HANDOFF.md).

Cần cấu hình các biến môi trường sau trên service:

```env
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=
LIVEKIT_PUBLIC_URL=wss://your-livekit-host
LIVEKIT_URL=https://your-livekit-host
```

Webhook LiveKit cần trỏ về `POST /livekit/webhook`. Endpoint xác thực chữ ký bằng
`LIVEKIT_API_KEY` và `LIVEKIT_API_SECRET`, sau đó cập nhật phiên phòng, lịch sử
tham gia và trạng thái recording trong database.

Endpoint nhận raw body `application/webhook+json` bằng middleware riêng của module;
thiếu/sai chữ ký trả 401, lỗi xử lý DB trả 500 để retry. Room finished chỉ đóng
phiên khớp SID, không ghi đè thời điểm kết thúc khi event lặp. Không gọi webhook
từ FE; cấu hình URL webhook trên LiveKit server là bước vận hành riêng.

Các biến tùy chọn gồm `LIVEKIT_JOIN_EARLY_MINUTES` (mặc định `0`),
`LIVEKIT_JOIN_LATE_MINUTES` (mặc định `30`), `LIVEKIT_TOKEN_TTL_SECONDS`
(mặc định `7200`), `LIVEKIT_ROOM_EMPTY_TIMEOUT_SECONDS`,
`LIVEKIT_ROOM_DEPARTURE_TIMEOUT_SECONDS` và `LIVEKIT_ROOM_MAX_PARTICIPANTS`.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
