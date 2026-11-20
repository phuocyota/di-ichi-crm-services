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
import { DocumentService } from './document.service';
import {
  CreateDocumentDto,
  UpdateDocumentDto,
} from './dto/create-document.dto';
import { GetDocumentDto } from './dto/get-document.dto';
import {
  DocumentListResponseDto,
  DocumentResponseDto,
} from './dto/document.dto';

@ApiTags('Tài liệu')
@ApiBearerAuth('access-token')
@Controller('document')
export class DocumentController {
  constructor(private readonly documentService: DocumentService) {}

  @Post()
  @Permission('document.create')
  @ApiOperation({ summary: 'Tạo Tài liệu' })
  @ApiCreatedResponse({ type: DocumentResponseDto })
  create(@Body() dto: CreateDocumentDto, @User() user: JwtPayload) {
    return this.documentService.create(dto, user);
  }

  @Get()
  @Permission('document.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Tài liệu' })
  @ApiOkResponse({ type: DocumentListResponseDto })
  findAll(@Query() query: GetDocumentDto, @User() user: JwtPayload) {
    return this.documentService.findAll(query, user);
  }

  @Get(':id')
  @Permission('document.read')
  @ApiOperation({ summary: 'Lấy chi tiết Tài liệu' })
  @ApiOkResponse({ type: DocumentResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.documentService.findOne(id);
  }

  @Patch(':id')
  @Permission('document.update')
  @ApiOperation({ summary: 'Cập nhật Tài liệu' })
  @ApiOkResponse({ type: DocumentResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDocumentDto,
    @User() user: JwtPayload,
  ) {
    return this.documentService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('document.delete')
  @ApiOperation({ summary: 'Xóa Tài liệu' })
  @ApiOkResponse({ type: DocumentResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.documentService.remove(id);
  }
}
