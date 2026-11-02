import type { QueryRunner } from 'typeorm';
import { HardenAccountIdentity1793404800000 } from './migrations/1793404800000-HardenAccountIdentity';

describe('Account identity migration safety', () => {
  it('stops on legacy email collisions before changing any data or schema', async () => {
    const query = jest
      .fn<Promise<{ email: string }[]>, [string]>()
      .mockResolvedValue([{ email: 'collision@example.test' }]);
    await expect(
      new HardenAccountIdentity1793404800000().up({
        query,
      } as unknown as QueryRunner),
    ).rejects.toThrow('email tài khoản trùng');
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][0]).toMatch(/^SELECT /);
  });
});
