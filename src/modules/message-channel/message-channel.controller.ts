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
import { MessageChannelService } from './message-channel.service';
import {
  CreateMessageChannelDto,
  UpdateMessageChannelDto,
} from './dto/create-message-channel.dto';
import { GetMessageChannelDto } from './dto/get-message-channel.dto';
import {
  MessageChannelListResponseDto,
  MessageChannelResponseDto,
} from './dto/message-channel.dto';

@ApiTags('Kênh gửi tin')
@ApiBearerAuth('access-token')
@Controller('message-channel')
export class MessageChannelController {
  constructor(private readonly messageChannelService: MessageChannelService) {}

  @Post()
  @Permission('messageChannel.create')
  @ApiOperation({ summary: 'Tạo Kênh gửi tin' })
  @ApiCreatedResponse({ type: MessageChannelResponseDto })
  create(@Body() dto: CreateMessageChannelDto, @User() user: JwtPayload) {
    return this.messageChannelService.create(dto, user);
  }

  @Get()
  @Permission('messageChannel.read')
  @ApiOperation({ summary: 'Lấy danh sách Kênh gửi tin' })
  @ApiOkResponse({ type: MessageChannelListResponseDto })
  findAll(@Query() query: GetMessageChannelDto) {
    return this.messageChannelService.findAll(query);
  }

  @Get(':id')
  @Permission('messageChannel.read')
  @ApiOperation({ summary: 'Lấy chi tiết Kênh gửi tin' })
  @ApiOkResponse({ type: MessageChannelResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.messageChannelService.findOne(id);
  }

  @Patch(':id')
  @Permission('messageChannel.update')
  @ApiOperation({ summary: 'Cập nhật Kênh gửi tin' })
  @ApiOkResponse({ type: MessageChannelResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMessageChannelDto,
    @User() user: JwtPayload,
  ) {
    return this.messageChannelService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('messageChannel.delete')
  @ApiOperation({ summary: 'Xóa Kênh gửi tin' })
  @ApiOkResponse({ type: MessageChannelResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.messageChannelService.remove(id);
  }
}
