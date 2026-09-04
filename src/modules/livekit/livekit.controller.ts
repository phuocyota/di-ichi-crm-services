import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Request } from 'express';
import { Public } from 'src/common/decorator/public.decorator';
import { LiveKitWebhookService } from './livekit-webhook.service';
import { LiveKitService } from './livekit.service';

@Public()
@ApiExcludeController()
@Controller('livekit')
export class LiveKitController {
  constructor(
    private readonly liveKitService: LiveKitService,
    private readonly webhookService: LiveKitWebhookService,
  ) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('authorization') authorization?: string,
  ) {
    const event = await this.liveKitService.receiveWebhook(
      request.rawBody?.toString('utf8') ?? '',
      authorization,
    );
    await this.webhookService.handle(event);
    return { received: true };
  }
}
