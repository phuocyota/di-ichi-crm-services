import { Injectable } from '@nestjs/common';
import { BaseService } from 'src/common/sql/base.service';

@Injectable()
export class AppService extends BaseService {
  getHello(): string {
    return 'Hello World!';
  }
}
