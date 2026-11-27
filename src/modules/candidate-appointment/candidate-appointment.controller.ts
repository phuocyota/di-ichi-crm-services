import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Permission } from 'src/modules/permission/permission.decorator';
import { CandidateAppointmentService } from './candidate-appointment.service';
import {
  CandidateAppointmentListResponseDto,
  CandidateAppointmentResponseDto,
} from './dto/candidate-appointment.dto';
import {
  CreateCandidateAppointmentDto,
  UpdateCandidateAppointmentDto,
} from './dto/create-candidate-appointment.dto';
import { GetCandidateAppointmentDto } from './dto/get-candidate-appointment.dto';

@ApiTags('Lịch hẹn')
@ApiBearerAuth('access-token')
@Controller('appointments')
export class CandidateAppointmentController {
  constructor(private readonly service: CandidateAppointmentService) {}

  @Get()
  @Permission('candidateAppointment.read')
  @ApiOperation({ summary: 'Lấy danh sách lịch hẹn' })
  @ApiOkResponse({ type: CandidateAppointmentListResponseDto })
  findAll(
    @Query() query: GetCandidateAppointmentDto,
    @User() user: JwtPayload,
  ) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @Permission('candidateAppointment.read')
  @ApiOkResponse({ type: CandidateAppointmentResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string, @User() user: JwtPayload) {
    return this.service.findOne(id, user);
  }

  @Post()
  @Permission('candidateAppointment.create')
  @ApiCreatedResponse({ type: CandidateAppointmentResponseDto })
  create(@Body() dto: CreateCandidateAppointmentDto, @User() user: JwtPayload) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @Permission('candidateAppointment.update', { ownRecord: true })
  @ApiOkResponse({ type: CandidateAppointmentResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCandidateAppointmentDto,
    @User() user: JwtPayload,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('candidateAppointment.delete', { ownRecord: true })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  remove(@Param('id', ParseUUIDPipe) id: string, @User() user: JwtPayload) {
    return this.service.remove(id, user);
  }
}
