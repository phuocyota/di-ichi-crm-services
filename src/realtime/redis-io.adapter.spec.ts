import { observeAdapterClient, RedisIoAdapter } from './redis-io.adapter';

describe('RedisIoAdapter', () => {
  it('bắt lỗi publish bất đồng bộ để worker không bị unhandled rejection', async () => {
    const onFailure = jest.fn();
    const client = observeAdapterClient(
      { publish: () => Promise.reject(new Error('down')) },
      onFailure,
    );
    await expect(client.publish()).resolves.toBeUndefined();
    expect(onFailure).toHaveBeenCalledTimes(1);
  });

  it('bắt lỗi ném đồng bộ khi client đang mất kết nối', async () => {
    const onFailure = jest.fn();
    const client = observeAdapterClient(
      {
        subscribe: () => {
          throw new Error('closed');
        },
      },
      onFailure,
    );
    await expect(client.subscribe()).resolves.toBeUndefined();
    expect(onFailure).toHaveBeenCalledTimes(1);
  });

  it('giữ nguyên các lệnh khác và this của client', () => {
    const client = observeAdapterClient(
      {
        name: 'pub',
        hello(this: { name: string }) {
          return this.name;
        },
      },
      jest.fn(),
    );
    expect(client.hello()).toBe('pub');
  });

  it('không cho tạo Socket.IO server trước khi kết nối Redis', () => {
    const adapter = new RedisIoAdapter(
      undefined as never,
      'redis://127.0.0.1:1',
    );
    expect(() => adapter.createIOServer(0)).toThrow('connect()');
  });
});
