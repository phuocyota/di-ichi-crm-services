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
import { PermissionService } from './permission.service';
import {
  CreatePermissionDto,
  UpdatePermissionDto,
} from './dto/create-permission.dto';
import { GetPermissionDto } from './dto/get-permission.dto';
import {
  PermissionListResponseDto,
  PermissionResponseDto,
} from './dto/permission.dto';

@ApiTags('Quyền')
@ApiBearerAuth('access-token')
@Controller('permission')
export class PermissionController {
  constructor(private readonly permissionService: PermissionService) {}

  @Post()
  @Permission('permission.create')
  @ApiOperation({ summary: 'Tạo Quyền' })
  @ApiCreatedResponse({ type: PermissionResponseDto })
  create(@Body() dto: CreatePermissionDto, @User() user: JwtPayload) {
    return this.permissionService.create(dto, user);
  }

  @Get()
  @Permission('permission.read')
  @ApiOperation({ summary: 'Lấy danh sách Quyền' })
  @ApiOkResponse({ type: PermissionListResponseDto })
  findAll(@Query() query: GetPermissionDto) {
    return this.permissionService.findAll(query);
  }

  @Get(':id')
  @Permission('permission.read')
  @ApiOperation({ summary: 'Lấy chi tiết Quyền' })
  @ApiOkResponse({ type: PermissionResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.permissionService.findOne(id);
  }

  @Patch(':id')
  @Permission('permission.update')
  @ApiOperation({ summary: 'Cập nhật Quyền' })
  @ApiOkResponse({ type: PermissionResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePermissionDto,
    @User() user: JwtPayload,
  ) {
    return this.permissionService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('permission.delete')
  @ApiOperation({ summary: 'Xóa Quyền' })
  @ApiOkResponse({ type: PermissionResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.permissionService.remove(id);
  }
}
