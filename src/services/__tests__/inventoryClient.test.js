import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../apiClient', () => ({ request: vi.fn() }));
vi.mock('../teamsClient', () => ({ teamsRequest: vi.fn() }));

import { request } from '../apiClient';
import { teamsRequest } from '../teamsClient';
import {
  fetchInventory,
  addInventoryMovement,
  createInventoryItem,
  findItemByIdentifier,
} from '../inventoryClient';

describe('inventoryClient (UaldoBusiness)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lee el inventario de UaldoBusiness, no de NexoTeams, y junta todas las páginas', async () => {
    request
      .mockResolvedValueOnce({ ok: true, data: { items: [{ id: 1, name: 'Arroz', sku: 'A1' }], meta: { last_page: 2, total: 2 }, totals: { count: 2, low_stock_count: 1 } } })
      .mockResolvedValueOnce({ ok: true, data: { items: [{ id: 2, name: 'Aceite' }], meta: { last_page: 2, total: 2 }, totals: { count: 2, low_stock_count: 1 } } });

    const res = await fetchInventory();

    expect(teamsRequest).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledWith('/inventory?page=1');
    expect(request).toHaveBeenCalledWith('/inventory?page=2');
    expect(res.data.items.map((i) => i.id)).toEqual([1, 2]);
    expect(res.data.items[0].code).toBe('A1');
    expect(res.data.summary).toEqual({ total_items: 2, low_stock_count: 1 });
  });

  it('traduce el tipo de movimiento al kind del backend', async () => {
    request.mockResolvedValue({ ok: true, data: {} });

    await addInventoryMovement(7, { type: 'input', quantity: '2.5', reason: ' compra ' });
    const [path, opts] = request.mock.calls[0];
    expect(path).toBe('/inventory/7/movements');
    expect(opts.method).toBe('POST');
    expect(opts.body).toMatchObject({ kind: 'entrada', quantity: 2.5, reason: 'compra' });
    expect(opts.body.client_uuid).toMatch(/^[0-9a-f-]{36}$/);

    await addInventoryMovement(7, { type: 'adjustment', quantity: 10 });
    expect(request.mock.calls[1][1].body.kind).toBe('conteo');
  });

  it('no envía el movimiento si no hay insumo', async () => {
    const res = await addInventoryMovement(0, { type: 'input', quantity: 1 });
    expect(res.ok).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it('crea el insumo y carga el stock inicial como entrada', async () => {
    request
      .mockResolvedValueOnce({ ok: true, status: 201, data: { item: { id: 9 } } })
      .mockResolvedValueOnce({ ok: true, status: 201, data: {} });

    const res = await createInventoryItem({ name: 'Sal', code: 'S1', unit: 'KG', stock: '5', min_stock: '1', reorder_point: '' });

    expect(res.ok).toBe(true);
    expect(request.mock.calls[0][0]).toBe('/inventory/items');
    expect(request.mock.calls[0][1].body).toEqual({ name: 'Sal', unit: 'KG', type: 'supply', min_stock: 1, sku: 'S1' });
    expect(request.mock.calls[1][0]).toBe('/inventory/9/movements');
    expect(request.mock.calls[1][1].body).toMatchObject({ kind: 'entrada', quantity: 5 });
  });

  it('encuentra un insumo por código o nombre', () => {
    const items = [{ id: 1, name: 'Arroz', code: 'A1' }, { id: 2, name: 'Aceite de oliva', code: 'B2' }];
    expect(findItemByIdentifier(items, 'a1').id).toBe(1);
    expect(findItemByIdentifier(items, 'ARROZ').id).toBe(1);
    expect(findItemByIdentifier(items, 'oliva').id).toBe(2);
    expect(findItemByIdentifier(items, 'zzz')).toBeNull();
  });
});
