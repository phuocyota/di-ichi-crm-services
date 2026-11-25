import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Permission } from 'src/modules/permission/permission.decorator';
import { AcademicDirectoryService } from './academic-directory.service';

@ApiTags('Danh mục khóa học / lớp học')
@ApiBearerAuth('access-token')
@Controller('academic-directory')
export class AcademicDirectoryController {
  constructor(private readonly service: AcademicDirectoryService) {}

  @Get()
  @Permission('class.read')
  @ApiOperation({
    summary:
      'Khóa học và lớp học của chi nhánh kèm tên giáo viên, phòng, lịch tuần và sĩ số hiện tại',
  })
  directory(@User() user: JwtPayload) {
    return this.service.directory(user);
  }

  @Get('classes/:id/students')
  @Permission('student.read')
  @ApiOperation({ summary: 'Học viên đang ghi danh hiện tại của một lớp' })
  classStudents(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.classStudents(user, id);
  }
}
