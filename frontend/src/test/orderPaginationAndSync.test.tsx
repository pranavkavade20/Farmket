import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '@/lib/api';
import { orderService } from '@/features/orders/services/orderService';

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Order Pagination & Live Refresh Contract (Web)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches all paginated order pages when next is returned', async () => {
    const mockedGet = vi.mocked(api.get);
    mockedGet
      .mockResolvedValueOnce({
        data: {
          count: 2,
          next: 'http://localhost:8000/api/orders/orders/?page=2&page_size=100',
          previous: null,
          results: [{ id: 2, order_number: 'ORD-0002' }],
        },
      })
      .mockResolvedValueOnce({
        data: {
          count: 2,
          next: null,
          previous: 'http://localhost:8000/api/orders/orders/?page=1&page_size=100',
          results: [{ id: 1, order_number: 'ORD-0001' }],
        },
      });

    const result = await orderService.getOrders();
    expect(mockedGet).toHaveBeenCalledTimes(2);
    expect(mockedGet).toHaveBeenNthCalledWith(1, '/orders/orders/', {
      params: { page: 1, page_size: 100 },
    });
    expect(mockedGet).toHaveBeenNthCalledWith(2, '/orders/orders/', {
      params: { page: 2, page_size: 100 },
    });
    expect(result.count).toBe(2);
    expect(result.results.map((o) => o.id)).toEqual([2, 1]);
  });
});
