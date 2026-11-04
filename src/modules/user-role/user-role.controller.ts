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
import { UserRoleService } from './user-role.service';
import {
  CreateUserRoleDto,
  UpdateUserRoleDto,
} from './dto/create-user-role.dto';
import { GetUserRoleDto } from './dto/get-user-role.dto';
import {
  UserRoleListResponseDto,
  UserRoleResponseDto,
} from './dto/user-role.dto';

@ApiTags('Gán vai trò')
@ApiBearerAuth('access-token')
@Controller('user-role')
export class UserRoleController {
  constructor(private readonly userRoleService: UserRoleService) {}

  @Post()
  @Permission('userRole.create')
  @ApiOperation({ summary: 'Tạo Gán vai trò' })
  @ApiCreatedResponse({ type: UserRoleResponseDto })
  create(@Body() dto: CreateUserRoleDto, @User() user: JwtPayload) {
    return this.userRoleService.create(dto, user);
  }

  @Get()
  @Permission('userRole.read')
  @ApiOperation({ summary: 'Lấy danh sách Gán vai trò' })
  @ApiOkResponse({ type: UserRoleListResponseDto })
  findAll(@Query() query: GetUserRoleDto) {
    return this.userRoleService.findAll(query);
  }

  @Get(':id')
  @Permission('userRole.read')
  @ApiOperation({ summary: 'Lấy chi tiết Gán vai trò' })
  @ApiOkResponse({ type: UserRoleResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.userRoleService.findOne(id);
  }

  @Patch(':id')
  @Permission('userRole.update')
  @ApiOperation({ summary: 'Cập nhật Gán vai trò' })
  @ApiOkResponse({ type: UserRoleResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserRoleDto,
    @User() user: JwtPayload,
  ) {
    return this.userRoleService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('userRole.delete')
  @ApiOperation({ summary: 'Xóa Gán vai trò' })
  @ApiOkResponse({ type: UserRoleResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.userRoleService.remove(id);
  }
}
