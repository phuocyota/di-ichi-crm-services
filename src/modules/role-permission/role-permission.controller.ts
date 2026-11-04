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
import { RolePermissionService } from './role-permission.service';
import {
  CreateRolePermissionDto,
  UpdateRolePermissionDto,
} from './dto/create-role-permission.dto';
import { GetRolePermissionDto } from './dto/get-role-permission.dto';
import {
  RolePermissionListResponseDto,
  RolePermissionResponseDto,
} from './dto/role-permission.dto';

@ApiTags('Gán quyền')
@ApiBearerAuth('access-token')
@Controller('role-permission')
export class RolePermissionController {
  constructor(private readonly rolePermissionService: RolePermissionService) {}

  @Post()
  @Permission('rolePermission.create')
  @ApiOperation({ summary: 'Tạo Gán quyền' })
  @ApiCreatedResponse({ type: RolePermissionResponseDto })
  create(@Body() dto: CreateRolePermissionDto, @User() user: JwtPayload) {
    return this.rolePermissionService.create(dto, user);
  }

  @Get()
  @Permission('rolePermission.read')
  @ApiOperation({ summary: 'Lấy danh sách Gán quyền' })
  @ApiOkResponse({ type: RolePermissionListResponseDto })
  findAll(@Query() query: GetRolePermissionDto) {
    return this.rolePermissionService.findAll(query);
  }

  @Get(':id')
  @Permission('rolePermission.read')
  @ApiOperation({ summary: 'Lấy chi tiết Gán quyền' })
  @ApiOkResponse({ type: RolePermissionResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.rolePermissionService.findOne(id);
  }

  @Patch(':id')
  @Permission('rolePermission.update')
  @ApiOperation({ summary: 'Cập nhật Gán quyền' })
  @ApiOkResponse({ type: RolePermissionResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRolePermissionDto,
    @User() user: JwtPayload,
  ) {
    return this.rolePermissionService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('rolePermission.delete')
  @ApiOperation({ summary: 'Xóa Gán quyền' })
  @ApiOkResponse({ type: RolePermissionResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.rolePermissionService.remove(id);
  }
}
