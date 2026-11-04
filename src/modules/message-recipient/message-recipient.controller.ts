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
import { MessageRecipientService } from './message-recipient.service';
import {
  CreateMessageRecipientDto,
  UpdateMessageRecipientDto,
} from './dto/create-message-recipient.dto';
import { GetMessageRecipientDto } from './dto/get-message-recipient.dto';
import {
  MessageRecipientListResponseDto,
  MessageRecipientResponseDto,
} from './dto/message-recipient.dto';

@ApiTags('Người nhận tin')
@ApiBearerAuth('access-token')
@Controller('message-recipient')
export class MessageRecipientController {
  constructor(
    private readonly messageRecipientService: MessageRecipientService,
  ) {}

  @Post()
  @Permission('messageRecipient.create')
  @ApiOperation({ summary: 'Tạo Người nhận tin' })
  @ApiCreatedResponse({ type: MessageRecipientResponseDto })
  create(@Body() dto: CreateMessageRecipientDto, @User() user: JwtPayload) {
    return this.messageRecipientService.create(dto, user);
  }

  @Get()
  @Permission('messageRecipient.read')
  @ApiOperation({ summary: 'Lấy danh sách Người nhận tin' })
  @ApiOkResponse({ type: MessageRecipientListResponseDto })
  findAll(@Query() query: GetMessageRecipientDto) {
    return this.messageRecipientService.findAll(query);
  }

  @Get(':id')
  @Permission('messageRecipient.read')
  @ApiOperation({ summary: 'Lấy chi tiết Người nhận tin' })
  @ApiOkResponse({ type: MessageRecipientResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.messageRecipientService.findOne(id);
  }

  @Patch(':id')
  @Permission('messageRecipient.update')
  @ApiOperation({ summary: 'Cập nhật Người nhận tin' })
  @ApiOkResponse({ type: MessageRecipientResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMessageRecipientDto,
    @User() user: JwtPayload,
  ) {
    return this.messageRecipientService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('messageRecipient.delete')
  @ApiOperation({ summary: 'Xóa Người nhận tin' })
  @ApiOkResponse({ type: MessageRecipientResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.messageRecipientService.remove(id);
  }
}
