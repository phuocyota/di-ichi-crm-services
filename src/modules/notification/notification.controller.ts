import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Permission } from 'src/modules/permission/permission.decorator';
import { NotificationService } from './notification.service';
import {
  CreateNotificationDto,
  UpdateNotificationDto,
} from './dto/create-notification.dto';
import { GetNotificationDto } from './dto/get-notification.dto';
import {
  NotificationListResponseDto,
  NotificationResponseDto,
} from './dto/notification.dto';

@ApiTags('Thông báo')
@ApiBearerAuth('access-token')
@Controller('notification')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Post()
  @Permission('notification.create')
  @ApiOperation({ summary: 'Tạo Thông báo' })
  @ApiCreatedResponse({ type: NotificationResponseDto })
  create(@Body() dto: CreateNotificationDto, @User() user: JwtPayload) {
    return this.notificationService.create(dto, user);
  }

  @Get()
  @Permission('notification.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Thông báo' })
  @ApiOkResponse({ type: NotificationListResponseDto })
  findAll(@Query() query: GetNotificationDto, @User() user: JwtPayload) {
    return this.notificationService.findAll(query, user);
  }

  @Get(':id')
  @Permission('notification.read')
  @ApiOperation({ summary: 'Lấy chi tiết Thông báo' })
  @ApiOkResponse({ type: NotificationResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.notificationService.findOne(id);
  }

  @Patch(':id')
  @Permission('notification.update')
  @ApiOperation({ summary: 'Cập nhật Thông báo' })
  @ApiOkResponse({ type: NotificationResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateNotificationDto,
    @User() user: JwtPayload,
  ) {
    return this.notificationService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('notification.delete')
  @ApiOperation({ summary: 'Xóa Thông báo' })
  @ApiOkResponse({ type: NotificationResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.notificationService.remove(id);
  }
}
