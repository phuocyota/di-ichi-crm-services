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
import { AuthSessionService } from './auth-session.service';
import {
  CreateAuthSessionDto,
  UpdateAuthSessionDto,
} from './dto/create-auth-session.dto';
import { GetAuthSessionDto } from './dto/get-auth-session.dto';
import {
  AuthSessionListResponseDto,
  AuthSessionResponseDto,
} from './dto/auth-session.dto';

@ApiTags('Phiên đăng nhập')
@ApiBearerAuth('access-token')
@Controller('auth-session')
export class AuthSessionController {
  constructor(private readonly authSessionService: AuthSessionService) {}

  @Post()
  @Permission('authSession.create')
  @ApiOperation({ summary: 'Tạo Phiên đăng nhập' })
  @ApiCreatedResponse({ type: AuthSessionResponseDto })
  create(@Body() dto: CreateAuthSessionDto, @User() user: JwtPayload) {
    return this.authSessionService.create(dto, user);
  }

  @Get()
  @Permission('authSession.read')
  @ApiOperation({ summary: 'Lấy danh sách Phiên đăng nhập' })
  @ApiOkResponse({ type: AuthSessionListResponseDto })
  findAll(@Query() query: GetAuthSessionDto) {
    return this.authSessionService.findAll(query);
  }

  @Get(':id')
  @Permission('authSession.read')
  @ApiOperation({ summary: 'Lấy chi tiết Phiên đăng nhập' })
  @ApiOkResponse({ type: AuthSessionResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.authSessionService.findOne(id);
  }

  @Patch(':id')
  @Permission('authSession.update')
  @ApiOperation({ summary: 'Cập nhật Phiên đăng nhập' })
  @ApiOkResponse({ type: AuthSessionResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAuthSessionDto,
    @User() user: JwtPayload,
  ) {
    return this.authSessionService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('authSession.delete')
  @ApiOperation({ summary: 'Xóa Phiên đăng nhập' })
  @ApiOkResponse({ type: AuthSessionResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.authSessionService.remove(id);
  }
}
