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
import { MessageJobService } from './message-job.service';
import {
  CreateMessageJobDto,
  UpdateMessageJobDto,
} from './dto/create-message-job.dto';
import { GetMessageJobDto } from './dto/get-message-job.dto';
import {
  MessageJobListResponseDto,
  MessageJobResponseDto,
} from './dto/message-job.dto';

@ApiTags('Tác vụ gửi tin')
@ApiBearerAuth('access-token')
@Controller('message-job')
export class MessageJobController {
  constructor(private readonly messageJobService: MessageJobService) {}

  @Post()
  @Permission('messageJob.create')
  @ApiOperation({ summary: 'Tạo Tác vụ gửi tin' })
  @ApiCreatedResponse({ type: MessageJobResponseDto })
  create(@Body() dto: CreateMessageJobDto, @User() user: JwtPayload) {
    return this.messageJobService.create(dto, user);
  }

  @Get()
  @Permission('messageJob.read')
  @ApiOperation({ summary: 'Lấy danh sách Tác vụ gửi tin' })
  @ApiOkResponse({ type: MessageJobListResponseDto })
  findAll(@Query() query: GetMessageJobDto) {
    return this.messageJobService.findAll(query);
  }

  @Get(':id')
  @Permission('messageJob.read')
  @ApiOperation({ summary: 'Lấy chi tiết Tác vụ gửi tin' })
  @ApiOkResponse({ type: MessageJobResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.messageJobService.findOne(id);
  }

  @Patch(':id')
  @Permission('messageJob.update')
  @ApiOperation({ summary: 'Cập nhật Tác vụ gửi tin' })
  @ApiOkResponse({ type: MessageJobResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMessageJobDto,
    @User() user: JwtPayload,
  ) {
    return this.messageJobService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('messageJob.delete')
  @ApiOperation({ summary: 'Xóa Tác vụ gửi tin' })
  @ApiOkResponse({ type: MessageJobResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.messageJobService.remove(id);
  }
}
