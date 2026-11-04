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
import { BranchService } from './branch.service';
import { CreateBranchDto, UpdateBranchDto } from './dto/create-branch.dto';
import { GetBranchDto } from './dto/get-branch.dto';
import { BranchListResponseDto, BranchResponseDto } from './dto/branch.dto';

@ApiTags('Cơ sở')
@ApiBearerAuth('access-token')
@Controller('branch')
export class BranchController {
  constructor(private readonly branchService: BranchService) {}

  @Post()
  @Permission('branch.create')
  @ApiOperation({ summary: 'Tạo Cơ sở' })
  @ApiCreatedResponse({ type: BranchResponseDto })
  create(@Body() dto: CreateBranchDto, @User() user: JwtPayload) {
    return this.branchService.create(dto, user);
  }

  @Get()
  @Permission('branch.read')
  @ApiOperation({ summary: 'Lấy danh sách Cơ sở' })
  @ApiOkResponse({ type: BranchListResponseDto })
  findAll(@Query() query: GetBranchDto) {
    return this.branchService.findAll(query);
  }

  @Get(':id')
  @Permission('branch.read')
  @ApiOperation({ summary: 'Lấy chi tiết Cơ sở' })
  @ApiOkResponse({ type: BranchResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.branchService.findOne(id);
  }

  @Patch(':id')
  @Permission('branch.update')
  @ApiOperation({ summary: 'Cập nhật Cơ sở' })
  @ApiOkResponse({ type: BranchResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBranchDto,
    @User() user: JwtPayload,
  ) {
    return this.branchService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('branch.delete')
  @ApiOperation({ summary: 'Xóa Cơ sở' })
  @ApiOkResponse({ type: BranchResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.branchService.remove(id);
  }
}
