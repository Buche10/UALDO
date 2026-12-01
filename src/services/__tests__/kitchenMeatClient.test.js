import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createKitchenMeatWithdrawal,
  fetchKitchenMeatBoard,
  fetchKitchenMeatMovements,
  normalizeKitchenMeatBoard,
  KITCHEN_MEAT_FORBIDDEN_MESSAGE,
} from '../kitchenMeatClient';
import { request } from '../apiClient';

vi.mock('../apiClient', () => ({
  request: vi.fn(),
}));

const rawBoard = {
  fecha: '2026-11-30',
  ayer: '2026-11-29',
  comandas_listas: false,
  sin_receta: [{ descripcion: 'Lomo saltado', cantidad: '2.000' }],
  cortes: [
    {
      inventory_item_id: 12,
      nombre: 'Lomo',
      unidad: 'unidad',
      habia_ayer: '5.000',
      sacado_de_bodega_ayer: '10.000',
      comandas_ayer: '8.000',
      otros_ayer: '-1.000',
      quedo_ayer: '6.000',
      sacado_hoy: '3.000',
      ahora: '9.000',
      en_bodega: '40.000',
    },
  ],
};

describe('kitchenMeatClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('normaliza la tabla conservando el texto original de cada cantidad', () => {
    const snapshot = JSON.stringify(rawBoard);
    const board = normalizeKitchenMeatBoard(rawBoard);

    expect(JSON.stringify(rawBoard)).toBe(snapshot);
    expect(board.comandas_listas).toBe(false);
    expect(board.sin_receta[0]).toEqual({ descripcion: 'Lomo saltado', codigo: null, cantidad: { texto: '2.000', valor: 2 } });
    expect(board.cortes[0].ahora).toEqual({ texto: '9.000', valor: 9 });
    expect(board.cortes[0].en_bodega.valor).toBe(40);
    expect(board.cortes[0].inventory_item_id).toBe(12);
  });

  it('rechaza una fecha inválida sin llamar a la red', async () => {
    await expect(fetchKitchenMeatBoard('30-11-2026')).rejects.toThrow();
    await expect(fetchKitchenMeatMovements({ date: 'mañana' })).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('pide la tabla de una fecha y normaliza la respuesta', async () => {
    request.mockResolvedValue({ ok: true, status: 200, data: { success: true, data: rawBoard } });

    const res = await fetchKitchenMeatBoard('2026-11-30');

    expect(request).toHaveBeenCalledWith('/restaurant/kitchen-meat?date=2026-11-30');
    expect(res.ok).toBe(true);
    expect(res.data.cortes[0].nombre).toBe('Lomo');
    expect(res.data.comandas_listas).toBe(false);
  });

  it('entrega el mensaje de permiso en 403', async () => {
    request.mockResolvedValue({ ok: false, status: 403, error: 'Forbidden' });

    const res = await fetchKitchenMeatBoard('2026-11-30');

    expect(res.ok).toBe(false);
    expect(res.error).toBe(KITCHEN_MEAT_FORBIDDEN_MESSAGE);
  });

  it('devuelve el mensaje del motor en 409 al retirar', async () => {
    request.mockResolvedValue({ ok: false, status: 409, error: 'La cocina de carnes no está activa en este negocio.' });

    const res = await createKitchenMeatWithdrawal({ clientUuid: 'uuid-1', lines: [{ inventory_item_id: 12, quantity: 2 }] });

    expect(res.ok).toBe(false);
    expect(res.status).toBe(409);
    expect(res.error).toBe('La cocina de carnes no está activa en este negocio.');
  });

  it('conserva los mensajes 422 por línea del motor', async () => {
    const errors = { 'lines.0.inventory_item_id': ['En bodega figuran 4 pedazos de Lomo.'] };
    request.mockResolvedValue({ ok: false, status: 422, error: 'En bodega figuran 4 pedazos de Lomo.', data: { message: '...', errors } });

    const res = await createKitchenMeatWithdrawal({ clientUuid: 'uuid-1', lines: [{ inventory_item_id: 12, quantity: 10 }] });

    expect(res.ok).toBe(false);
    expect(res.status).toBe(422);
    expect(res.data.errors).toEqual(errors);
  });

  it('envía el retiro con client_uuid y solo lo que corresponde', async () => {
    request.mockResolvedValue({ ok: true, status: 200, data: { data: { id: 3 } } });

    await createKitchenMeatWithdrawal({
      clientUuid: 'uuid-2',
      note: '  Para el mediodía ',
      lines: [{ inventory_item_id: 12, quantity: 10 }, { inventory_item_id: 13, quantity: 6 }],
    });

    expect(request).toHaveBeenCalledWith('/restaurant/kitchen-meat/withdrawals', {
      method: 'POST',
      body: {
        client_uuid: 'uuid-2',
        note: 'Para el mediodía',
        lines: [
          { inventory_item_id: 12, quantity: 10 },
          { inventory_item_id: 13, quantity: 6 },
        ],
      },
    });
  });

  it('rechaza un retiro inválido sin llamar a la red', async () => {
    await expect(createKitchenMeatWithdrawal({ clientUuid: '', lines: [{ inventory_item_id: 12, quantity: 1 }] })).rejects.toThrow();
    await expect(createKitchenMeatWithdrawal({ clientUuid: 'u', lines: [] })).rejects.toThrow();
    await expect(createKitchenMeatWithdrawal({ clientUuid: 'u', lines: [{ inventory_item_id: 12, quantity: 0 }] })).rejects.toThrow();
    await expect(createKitchenMeatWithdrawal({ clientUuid: 'u', lines: [{ inventory_item_id: 12, quantity: 1.5 }] })).rejects.toThrow();
    await expect(createKitchenMeatWithdrawal({ clientUuid: 'u', note: 'a'.repeat(201), lines: [{ inventory_item_id: 12, quantity: 1 }] })).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('normaliza el historial paginado', async () => {
    request.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        data: [
          { fecha: '2026-11-30', hora: '08:15', usuario: 'Mario', corte: 'Lomo', tipo: 'Sacado de bodega', cantidad: '10.000', lote: 'L1', motivo: 'Retiro de carne para cocina' },
          { fecha: '2026-11-30', hora: '07:00', usuario: 'Ualdo (comandas de RunFood)', corte: 'Lomo', tipo: 'Comandas', cantidad: '-8.000', lote: null, motivo: null },
        ],
        meta: { current_page: 2, last_page: 3 },
      },
    });

    const res = await fetchKitchenMeatMovements({ date: '2026-11-30', itemId: 12, page: 2 });

    expect(request).toHaveBeenCalledWith('/restaurant/kitchen-meat/movements?date=2026-11-30&item_id=12&page=2');
    expect(res.data.data).toHaveLength(2);
    expect(res.data.data[0].cantidad).toEqual({ texto: '10.000', valor: 10 });
    expect(res.data.data[1].usuario).toBe('Ualdo (comandas de RunFood)');
    expect(res.data.data[1].id).toBe('page-2-1');
    expect(res.data.meta).toEqual({ current_page: 2, last_page: 3 });
  });
});
