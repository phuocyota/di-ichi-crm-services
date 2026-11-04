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
import { UserAccountService } from './user-account.service';
import {
  CreateUserAccountDto,
  UpdateUserAccountDto,
} from './dto/create-user-account.dto';
import { GetUserAccountDto } from './dto/get-user-account.dto';
import {
  UserAccountListResponseDto,
  UserAccountResponseDto,
} from './dto/user-account.dto';

@ApiTags('Tài khoản')
@ApiBearerAuth('access-token')
@Controller('user-account')
export class UserAccountController {
  constructor(private readonly userAccountService: UserAccountService) {}

  @Post()
  @Permission('userAccount.create')
  @ApiOperation({ summary: 'Tạo Tài khoản' })
  @ApiCreatedResponse({ type: UserAccountResponseDto })
  create(@Body() dto: CreateUserAccountDto, @User() user: JwtPayload) {
    return this.userAccountService.create(dto, user);
  }

  @Get()
  @Permission('userAccount.read')
  @ApiOperation({ summary: 'Lấy danh sách Tài khoản' })
  @ApiOkResponse({ type: UserAccountListResponseDto })
  findAll(@Query() query: GetUserAccountDto) {
    return this.userAccountService.findAll(query);
  }

  @Get(':id')
  @Permission('userAccount.read')
  @ApiOperation({ summary: 'Lấy chi tiết Tài khoản' })
  @ApiOkResponse({ type: UserAccountResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.userAccountService.findOne(id);
  }

  @Patch(':id')
  @Permission('userAccount.update')
  @ApiOperation({ summary: 'Cập nhật Tài khoản' })
  @ApiOkResponse({ type: UserAccountResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserAccountDto,
    @User() user: JwtPayload,
  ) {
    return this.userAccountService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('userAccount.delete')
  @ApiOperation({ summary: 'Xóa Tài khoản' })
  @ApiOkResponse({ type: UserAccountResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.userAccountService.remove(id);
  }
}
