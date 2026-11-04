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
import { ClassRoomService } from './class-room.service';
import {
  CreateClassRoomDto,
  UpdateClassRoomDto,
} from './dto/create-class-room.dto';
import { GetClassRoomDto } from './dto/get-class-room.dto';
import {
  ClassRoomListResponseDto,
  ClassRoomResponseDto,
} from './dto/class-room.dto';

@ApiTags('Phòng học của lớp')
@ApiBearerAuth('access-token')
@Controller('class-room')
export class ClassRoomController {
  constructor(private readonly classRoomService: ClassRoomService) {}

  @Post()
  @Permission('classRoom.create')
  @ApiOperation({ summary: 'Tạo Phòng học của lớp' })
  @ApiCreatedResponse({ type: ClassRoomResponseDto })
  create(@Body() dto: CreateClassRoomDto, @User() user: JwtPayload) {
    return this.classRoomService.create(dto, user);
  }

  @Get()
  @Permission('classRoom.read')
  @ApiOperation({ summary: 'Lấy danh sách Phòng học của lớp' })
  @ApiOkResponse({ type: ClassRoomListResponseDto })
  findAll(@Query() query: GetClassRoomDto) {
    return this.classRoomService.findAll(query);
  }

  @Get(':id')
  @Permission('classRoom.read')
  @ApiOperation({ summary: 'Lấy chi tiết Phòng học của lớp' })
  @ApiOkResponse({ type: ClassRoomResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.classRoomService.findOne(id);
  }

  @Patch(':id')
  @Permission('classRoom.update')
  @ApiOperation({ summary: 'Cập nhật Phòng học của lớp' })
  @ApiOkResponse({ type: ClassRoomResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClassRoomDto,
    @User() user: JwtPayload,
  ) {
    return this.classRoomService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('classRoom.delete')
  @ApiOperation({ summary: 'Xóa Phòng học của lớp' })
  @ApiOkResponse({ type: ClassRoomResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.classRoomService.remove(id);
  }
}
