import { BadRequestException, Injectable } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { CrmService } from 'src/crm/crm.service';
import type { Payload, ResourcePolicy } from 'src/crm/resource-policy';
@Injectable()
export class AuthSessionResourcePolicy implements ResourcePolicy {
  constructor(crm: CrmService) {
    crm.registerPolicy('authSession', this);
  }
  async prepareInput(input: Payload): Promise<Payload> {
    if ('refreshTokenHash' in input)
      throw new BadRequestException('Không được gửi trực tiếp giá trị hash');
    const body = { ...input };
    if (body.refreshToken !== undefined) {
      if (typeof body.refreshToken !== 'string' || !body.refreshToken)
        throw new BadRequestException('refreshToken không hợp lệ');
      body.refreshTokenHash = await hash(body.refreshToken, 12);
      delete body.refreshToken;
    }
    return body;
  }
}
