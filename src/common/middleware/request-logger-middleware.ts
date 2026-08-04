import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { sanitizeData } from '../utils/sanitize-data.util';

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger(RequestLoggerMiddleware.name);

  use(req: Request, res: Response, next: NextFunction) {
    this.logger.log(
      JSON.stringify({
        direction: 'request',
        method: req.method,
        url: req.originalUrl,
        ip: req.ip,
        body: sanitizeData(req.body),
      }),
    );
    next();
  }
}
