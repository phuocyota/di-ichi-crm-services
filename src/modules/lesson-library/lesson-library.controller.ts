import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { LessonLibraryService } from './lesson-library.service';
import type { LibraryUpload } from './lesson-library.service';
import {
  LibraryLessonDto,
  LibraryLinkDto,
  LibraryQueryDto,
  LibraryShareDto,
} from './lesson-library.dto';

@ApiTags('Thư viện bài giảng')
@ApiBearerAuth('access-token')
@Controller('lesson-library')
export class LessonLibraryController {
  constructor(private readonly service: LessonLibraryService) {}
  @Get('options') options(@User() u: JwtPayload) {
    return this.service.options(u);
  }
  @Get() list(@User() u: JwtPayload, @Query() q: LibraryQueryDto) {
    return this.service.list(u, q);
  }
  @Post() create(@User() u: JwtPayload, @Body() dto: LibraryLessonDto) {
    return this.service.save(u, dto);
  }
  @Get(':id') get(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.get(u, id);
  }
  @Put(':id') update(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LibraryLessonDto,
  ) {
    return this.service.save(u, dto, id);
  }
  @Delete(':id') remove(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(u, id);
  }
  @Get(':id/shares') shares(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.shares(u, id);
  }
  @Post(':id/shares') share(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LibraryShareDto,
  ) {
    return this.service.setShare(u, id, dto.teacherId, true);
  }
  @Delete(':id/shares/:teacherId') unshare(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
  ) {
    return this.service.setShare(u, id, teacherId, false);
  }
  @Post(':id/links') link(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LibraryLinkDto,
  ) {
    return this.service.link(u, id, dto);
  }
  @Post(':id/files')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 100 * 1024 * 1024, files: 1 },
    }),
  )
  upload(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: LibraryUpload,
  ) {
    return this.service.upload(u, id, file);
  }
  @Delete(':id/assets/:assetId') removeAsset(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assetId', ParseUUIDPipe) assetId: string,
  ) {
    return this.service.removeAsset(u, id, assetId);
  }
  @Get(':id/assets/:assetId/file')
  async file(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Res() res: Response,
  ) {
    const { asset, buffer } = await this.service.file(u, id, assetId);
    res.setHeader('Content-Type', asset.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(asset.name)}`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  }
}
