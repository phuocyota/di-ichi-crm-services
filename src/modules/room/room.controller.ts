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
  UseGuards,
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
import { Roles } from 'src/common/decorator/roles.decorator';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { UserType } from 'src/common/enum/user-type.enum';
import { RoomService } from './room.service';
import { CreateRoomDto, UpdateRoomDto } from './dto/create-room.dto';
import { GetRoomDto } from './dto/get-room.dto';
import { RoomListResponseDto, RoomResponseDto } from './dto/room.dto';

@ApiTags('Phòng học')
@ApiBearerAuth('access-token')
@Controller('room')
export class RoomController {
  constructor(private readonly roomService: RoomService) {}

  @Post()
  @Permission('room.create')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Tạo Phòng học' })
  @ApiCreatedResponse({ type: RoomResponseDto })
  create(@Body() dto: CreateRoomDto, @User() user: JwtPayload) {
    return this.roomService.create(dto, user);
  }

  @Get()
  @Permission('room.read')
  @ApiOperation({ summary: 'Lấy danh sách Phòng học' })
  @ApiOkResponse({ type: RoomListResponseDto })
  findAll(@Query() query: GetRoomDto) {
    return this.roomService.findAll(query);
  }

  @Get(':id')
  @Permission('room.read')
  @ApiOperation({ summary: 'Lấy chi tiết Phòng học' })
  @ApiOkResponse({ type: RoomResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.roomService.findOne(id);
  }

  @Patch(':id')
  @Permission('room.update')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Cập nhật Phòng học' })
  @ApiOkResponse({ type: RoomResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoomDto,
    @User() user: JwtPayload,
  ) {
    return this.roomService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('room.delete')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Xóa Phòng học' })
  @ApiOkResponse({ type: RoomResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.roomService.remove(id);
  }
}
