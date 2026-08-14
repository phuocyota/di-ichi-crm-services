import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Permission } from 'src/crm/permission.decorator';
import { CreatePotentialCandidateDto } from './dto/create-potential-candidate.dto';
import { PotentialCandidateResponseDto } from './dto/potential-candidate.dto';
import { PotentialCandidateService } from './potential-candidate.service';

@ApiTags('Ứng viên tiềm năng')
@ApiBearerAuth('access-token')
@Controller('potential-candidates')
export class PotentialCandidateController {
  constructor(
    private readonly potentialCandidateService: PotentialCandidateService,
  ) {}

  @Post()
  @Permission('student.create')
  @ApiOperation({ summary: 'Tạo hồ sơ học viên tiềm năng' })
  @ApiCreatedResponse({ type: PotentialCandidateResponseDto })
  create(@Body() dto: CreatePotentialCandidateDto, @User() user: JwtPayload) {
    return this.potentialCandidateService.create(dto, user);
  }
}
