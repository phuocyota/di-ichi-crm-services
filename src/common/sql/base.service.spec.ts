import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { EntityManager, Repository } from 'typeorm';
import { BaseService } from './base.service';

class InfrastructureService extends BaseService {}

describe('BaseService contract', () => {
  it('fails explicitly when infrastructure has no CRUD binding', async () => {
    const service = new InfrastructureService();
    for (const method of [
      'create',
      'findAll',
      'findOne',
      'update',
      'remove',
      'delete',
      'hardDelete',
    ] as const) {
      await expect(
        Promise.resolve().then(() => service[method]()),
      ).rejects.toMatchObject({ status: 501 });
    }
  });
  it('passes the transaction manager to the callback', async () => {
    const manager = { transaction: jest.fn() };
    const transactional = {
      getRepository: jest.fn(),
    } as unknown as EntityManager;
    manager.transaction.mockImplementation(
      (work: (m: EntityManager) => Promise<unknown>) => work(transactional),
    );
    class EntityService extends BaseService<{ id: string }> {}
    const service = new EntityService({ manager } as unknown as Repository<{
      id: string;
    }>);
    const result = await service.runInTransaction((m) => {
      expect(m).toBe(transactional);
      return Promise.resolve('committed');
    });
    expect(result).toBe('committed');
  });
  it('never queries the first row when a repository lookup has no id', async () => {
    const findOne = jest.fn();
    class EntityService extends BaseService<{ id: string }> {}
    const service = new EntityService({ findOne } as unknown as Repository<{
      id: string;
    }>);
    await expect(service.findOne()).rejects.toMatchObject({ status: 400 });
    expect(findOne).not.toHaveBeenCalled();
  });
  it('keeps specialized authorization on delete aliases', async () => {
    class OwnedService extends BaseService {
      remove(id: string, actor: string) {
        if (actor !== 'owner') throw new ForbiddenException();
        return Promise.resolve({ id });
      }
    }
    const service = new OwnedService();
    for (const method of ['delete', 'hardDelete'] as const) {
      await expect(
        Promise.resolve().then(() => service[method]('record', 'outsider')),
      ).rejects.toMatchObject({ status: 403 });
      await expect(service[method]('record', 'owner')).resolves.toEqual({
        id: 'record',
      });
    }
  });
  it('does not turn forbidden reads into not-found results', async () => {
    class ReadService extends BaseService {
      findOne(id: string): Promise<object> {
        return Promise.reject(
          id === 'hidden' ? new ForbiddenException() : new NotFoundException(),
        );
      }
    }
    const service = new ReadService();
    await expect(service.findById('absent')).resolves.toBeNull();
    await expect(service.findById('hidden')).rejects.toMatchObject({
      status: 403,
    });
  });
});
