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
import { ClassDocumentService } from './class-document.service';
import {
  CreateClassDocumentDto,
  UpdateClassDocumentDto,
} from './dto/create-class-document.dto';
import { GetClassDocumentDto } from './dto/get-class-document.dto';
import {
  ClassDocumentListResponseDto,
  ClassDocumentResponseDto,
} from './dto/class-document.dto';

@ApiTags('Gán tài liệu cho lớp')
@ApiBearerAuth('access-token')
@Controller('class-document')
export class ClassDocumentController {
  constructor(private readonly classDocumentService: ClassDocumentService) {}

  @Post()
  @Permission('classDocument.create')
  @ApiOperation({ summary: 'Tạo Gán tài liệu cho lớp' })
  @ApiCreatedResponse({ type: ClassDocumentResponseDto })
  create(@Body() dto: CreateClassDocumentDto, @User() user: JwtPayload) {
    return this.classDocumentService.create(dto, user);
  }

  @Get()
  @Permission('classDocument.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Gán tài liệu cho lớp' })
  @ApiOkResponse({ type: ClassDocumentListResponseDto })
  findAll(@Query() query: GetClassDocumentDto, @User() user: JwtPayload) {
    return this.classDocumentService.findAll(query, user);
  }

  @Get(':id')
  @Permission('classDocument.read')
  @ApiOperation({ summary: 'Lấy chi tiết Gán tài liệu cho lớp' })
  @ApiOkResponse({ type: ClassDocumentResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.classDocumentService.findOne(id);
  }

  @Patch(':id')
  @Permission('classDocument.update')
  @ApiOperation({ summary: 'Cập nhật Gán tài liệu cho lớp' })
  @ApiOkResponse({ type: ClassDocumentResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClassDocumentDto,
    @User() user: JwtPayload,
  ) {
    return this.classDocumentService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('classDocument.delete')
  @ApiOperation({ summary: 'Xóa Gán tài liệu cho lớp' })
  @ApiOkResponse({ type: ClassDocumentResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.classDocumentService.remove(id);
  }
}
