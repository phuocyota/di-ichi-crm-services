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
import { RoleService } from './role.service';
import { CreateRoleDto, UpdateRoleDto } from './dto/create-role.dto';
import { GetRoleDto } from './dto/get-role.dto';
import { RoleListResponseDto, RoleResponseDto } from './dto/role.dto';

@ApiTags('Vai trò')
@ApiBearerAuth('access-token')
@Controller('role')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Post()
  @Permission('role.create')
  @ApiOperation({ summary: 'Tạo Vai trò' })
  @ApiCreatedResponse({ type: RoleResponseDto })
  create(@Body() dto: CreateRoleDto, @User() user: JwtPayload) {
    return this.roleService.create(dto, user);
  }

  @Get()
  @Permission('role.read')
  @ApiOperation({ summary: 'Lấy danh sách Vai trò' })
  @ApiOkResponse({ type: RoleListResponseDto })
  findAll(@Query() query: GetRoleDto) {
    return this.roleService.findAll(query);
  }

  @Get(':id')
  @Permission('role.read')
  @ApiOperation({ summary: 'Lấy chi tiết Vai trò' })
  @ApiOkResponse({ type: RoleResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.roleService.findOne(id);
  }

  @Patch(':id')
  @Permission('role.update')
  @ApiOperation({ summary: 'Cập nhật Vai trò' })
  @ApiOkResponse({ type: RoleResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
    @User() user: JwtPayload,
  ) {
    return this.roleService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('role.delete')
  @ApiOperation({ summary: 'Xóa Vai trò' })
  @ApiOkResponse({ type: RoleResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.roleService.remove(id);
  }
}
