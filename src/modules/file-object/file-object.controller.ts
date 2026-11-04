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
import { FileObjectService } from './file-object.service';
import {
  CreateFileObjectDto,
  UpdateFileObjectDto,
} from './dto/create-file-object.dto';
import { GetFileObjectDto } from './dto/get-file-object.dto';
import {
  FileObjectListResponseDto,
  FileObjectResponseDto,
} from './dto/file-object.dto';

@ApiTags('Tệp tin')
@ApiBearerAuth('access-token')
@Controller('file-object')
export class FileObjectController {
  constructor(private readonly fileObjectService: FileObjectService) {}

  @Post()
  @Permission('fileObject.create')
  @ApiOperation({ summary: 'Tạo Tệp tin' })
  @ApiCreatedResponse({ type: FileObjectResponseDto })
  create(@Body() dto: CreateFileObjectDto, @User() user: JwtPayload) {
    return this.fileObjectService.create(dto, user);
  }

  @Get()
  @Permission('fileObject.read')
  @ApiOperation({ summary: 'Lấy danh sách Tệp tin' })
  @ApiOkResponse({ type: FileObjectListResponseDto })
  findAll(@Query() query: GetFileObjectDto) {
    return this.fileObjectService.findAll(query);
  }

  @Get(':id')
  @Permission('fileObject.read')
  @ApiOperation({ summary: 'Lấy chi tiết Tệp tin' })
  @ApiOkResponse({ type: FileObjectResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.fileObjectService.findOne(id);
  }

  @Patch(':id')
  @Permission('fileObject.update')
  @ApiOperation({ summary: 'Cập nhật Tệp tin' })
  @ApiOkResponse({ type: FileObjectResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFileObjectDto,
    @User() user: JwtPayload,
  ) {
    return this.fileObjectService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('fileObject.delete')
  @ApiOperation({ summary: 'Xóa Tệp tin' })
  @ApiOkResponse({ type: FileObjectResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.fileObjectService.remove(id);
  }
}
