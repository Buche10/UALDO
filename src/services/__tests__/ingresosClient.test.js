import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as apiClient from '../apiClient';
import {
  listIngresos,
  listAllIngresos,
  getIngreso,
  createIngreso,
  correctIngreso,
  annulIngreso,
  acceptIngreso,
  rejectIngreso,
  decideIngresos,
  getKitchenSettings,
  mapIngresoError,
} from '../ingresosClient';
import { INGRESO_CHANGED_MESSAGE } from '../ingresosNormalizers';

vi.mock('../apiClient', () => ({
  request: vi.fn(),
}));

const ok = (data, status = 200) => ({ ok: true, status, data });

describe('ingresosClient (Brief 63p)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('valida antes de llamar', () => {
    it('rechaza filtros inválidos sin llamar al motor', async () => {
      const bad = await listIngresos({ status: 'otro' });
      expect(bad.ok).toBe(false);
      expect(bad.status).toBe(400);
      const badDate = await listIngresos({ fecha: '2026-13-01' });
      expect(badDate.ok).toBe(false);
      expect(apiClient.request).not.toHaveBeenCalled();
    });

    it('rechaza ids y versiones que no son enteros positivos', async () => {
      expect((await getIngreso('abc')).status).toBe(400);
      expect((await correctIngreso(0, {}, 1)).status).toBe(400);
      expect((await correctIngreso(1, {}, 'x')).status).toBe(400);
      expect((await annulIngreso(-3)).status).toBe(400);
      expect((await acceptIngreso(1, 0)).status).toBe(400);
      expect((await rejectIngreso(1, 'no llegó', null)).status).toBe(400);
      expect(apiClient.request).not.toHaveBeenCalled();
    });

    it('rechaza cantidades inválidas antes de crear', async () => {
      const res = await createIngreso({ inventory_item_id: 4, quantity: '0', location: 'kitchen' });
      expect(res.ok).toBe(false);
      expect(res.status).toBe(422);
      expect(res.fieldErrors.quantity[0]).toMatch(/mayor que 0/);
      expect(apiClient.request).not.toHaveBeenCalled();
    });

    it('rechaza un motivo de rechazo demasiado corto', async () => {
      const res = await rejectIngreso(1, 'no', 2);
      expect(res.ok).toBe(false);
      expect(res.fieldErrors.reason).toHaveLength(1);
      expect(apiClient.request).not.toHaveBeenCalled();
    });

    it('rechaza un decide vacío o con más de 50 ingresos', async () => {
      expect((await decideIngresos({})).status).toBe(400);
      const many = Array.from({ length: 51 }, (_, i) => ({ id: i + 1, version: 1 }));
      expect((await decideIngresos({ accept: many })).status).toBe(400);
      expect(apiClient.request).not.toHaveBeenCalled();
    });
  });

  describe('listado y detalle', () => {
    it('lista con los filtros válidos', async () => {
      apiClient.request.mockResolvedValue(ok({ data: [], meta: { last_page: 1 } }));
      const res = await listIngresos({ status: 'pendiente', fecha: '2026-12-01', mine: true, page: 2 });
      expect(res.ok).toBe(true);
      expect(apiClient.request).toHaveBeenCalledWith(
        '/inventory/ingresos?page=2&status=pendiente&fecha=2026-12-01&mine=1'
      );
    });

    it('trae todas las páginas hasta last_page', async () => {
      apiClient.request
        .mockResolvedValueOnce(ok({ data: [{ id: 1 }], meta: { last_page: 2 } }))
        .mockResolvedValueOnce(ok({ data: [{ id: 2 }], meta: { last_page: 2 } }));
      const res = await listAllIngresos({ status: 'pendiente' });
      expect(res.ingresos.map((i) => i.id)).toEqual([1, 2]);
      expect(apiClient.request).toHaveBeenCalledTimes(2);
    });

    it('detiene la carga si una página falla', async () => {
      apiClient.request.mockResolvedValue({ ok: false, status: 403, error: 'No', data: { message: 'No' } });
      const res = await listAllIngresos({});
      expect(res.ok).toBe(false);
      expect(res.error).toBe('No');
    });

    it('pide el detalle por id', async () => {
      apiClient.request.mockResolvedValue(ok({ data: { id: 7 }, eventos: [] }, 200));
      const res = await getIngreso('7');
      expect(apiClient.request).toHaveBeenCalledWith('/inventory/ingresos/7');
      expect(res.ok).toBe(true);
    });
  });

  describe('createIngreso', () => {
    it('genera un client_uuid con crypto.randomUUID', async () => {
      const spy = vi.spyOn(crypto, 'randomUUID').mockReturnValue('uuid-1');
      apiClient.request.mockResolvedValue(ok({ data: { id: 1 } }, 201));
      await createIngreso({ inventory_item_id: 3, quantity: '2,5', location: 'kitchen', origen: 'compra' });
      expect(apiClient.request).toHaveBeenCalledWith('/inventory/ingresos', {
        method: 'POST',
        body: { inventory_item_id: 3, quantity: '2.5', location: 'kitchen', origen: 'compra', client_uuid: 'uuid-1' },
      });
      spy.mockRestore();
    });

    it('reutiliza el client_uuid cuando el usuario reintenta', async () => {
      apiClient.request.mockResolvedValue(ok({ data: { id: 1 } }, 201));
      await createIngreso({ inventory_item_id: 3, quantity: '1', location: 'warehouse', client_uuid: 'mismo-uuid' });
      await createIngreso({ inventory_item_id: 3, quantity: '1', location: 'warehouse', client_uuid: 'mismo-uuid' });
      const bodies = apiClient.request.mock.calls.map((call) => call[1].body.client_uuid);
      expect(bodies).toEqual(['mismo-uuid', 'mismo-uuid']);
    });

    it('limpia y recorta los campos opcionales', async () => {
      apiClient.request.mockResolvedValue(ok({ data: { id: 1 } }, 201));
      await createIngreso({
        inventory_item_id: 3, quantity: '1', location: ' Kitchen ', proveedor: 'x',
        supplier_id: '9', note: '  llegó tarde  ', origen: 'otro',
      });
      expect(apiClient.request.mock.calls[0][1].body).toEqual({
        inventory_item_id: 3, quantity: '1', location: 'kitchen', origen: 'otro', supplier_id: 9, note: 'llegó tarde', client_uuid: expect.any(String),
      });
    });

    it('devuelve el estado del motor (201 o 200 si fue aceptado directo)', async () => {
      apiClient.request.mockResolvedValue({ ok: true, status: 200, data: { data: { id: 1, status: 'aceptado' } } });
      const res = await createIngreso({ inventory_item_id: 3, quantity: '1', location: 'lounge' });
      expect(res.status).toBe(200);
      expect(res.data.data.status).toBe('aceptado');
    });
  });

  describe('version en corregir, aceptar, rechazar y decide', () => {
    it('corregir envía PUT con version', async () => {
      apiClient.request.mockResolvedValue(ok({ data: { id: 5, version: 3 } }));
      const res = await correctIngreso(5, { quantity: '4', note: 'x' }, 2);
      expect(res.ok).toBe(true);
      expect(apiClient.request).toHaveBeenCalledWith('/inventory/ingresos/5', {
        method: 'PUT',
        body: { quantity: '4', note: 'x', version: 2 },
      });
    });

    it('aceptar y rechazar envían version', async () => {
      apiClient.request.mockResolvedValue(ok({ data: { id: 5 } }));
      await acceptIngreso(5, 3);
      await rejectIngreso(5, '  no llegó  ', 3);
      expect(apiClient.request).toHaveBeenNthCalledWith(1, '/inventory/ingresos/5/accept', { method: 'POST', body: { version: 3 } });
      expect(apiClient.request).toHaveBeenNthCalledWith(2, '/inventory/ingresos/5/reject', {
        method: 'POST', body: { reason: 'no llegó', version: 3 },
      });
    });

    it('anular llama a annul', async () => {
      apiClient.request.mockResolvedValue(ok({ data: { id: 5, status: 'anulado' } }));
      await annulIngreso(5);
      expect(apiClient.request).toHaveBeenCalledWith('/inventory/ingresos/5/annul', { method: 'POST' });
    });

    it('decide envía id, version y motivo por ingreso', async () => {
      apiClient.request.mockResolvedValue(ok({ data: { aceptados: 1, rechazados: 1, resultados: [] } }));
      await decideIngresos({ accept: [{ id: 1, version: 1 }], reject: [{ id: 2, reason: 'mal anotado', version: 4 }] });
      expect(apiClient.request).toHaveBeenCalledWith('/inventory/ingresos/decide', {
        method: 'POST',
        body: { accept: [{ id: 1, version: 1 }], reject: [{ id: 2, version: 4, reason: 'mal anotado' }] },
      });
    });
  });

  describe('errores', () => {
    it('403 devuelve el mensaje del motor', () => {
      const res = mapIngresoError({ ok: false, status: 403, error: 'x', data: { message: 'No puedes anotar ingresos en Cocina.' } });
      expect(res.error).toBe('No puedes anotar ingresos en Cocina.');
      expect(res.conflict).toBe(false);
    });

    it('403 sin mensaje usa el texto claro', () => {
      expect(mapIngresoError({ ok: false, status: 403, error: 'Forbidden' }).error).toMatch(/permiso/);
    });

    it('409 devuelve el mensaje del cambio', () => {
      const res = mapIngresoError({ ok: false, status: 409, error: 'x', data: { message: INGRESO_CHANGED_MESSAGE } });
      expect(res.error).toBe(INGRESO_CHANGED_MESSAGE);
      expect(res.conflict).toBe(true);
    });

    it('409 sin mensaje usa el texto del brief', () => {
      expect(mapIngresoError({ ok: false, status: 409 }).error).toBe(INGRESO_CHANGED_MESSAGE);
    });

    it('422 expone los errores por campo del motor', () => {
      const res = mapIngresoError({ ok: false, status: 422, data: { message: 'Datos inválidos', errors: { location: ['Cocina solo guarda cortes de carne.'] } } });
      expect(res.fieldErrors.location).toEqual(['Cocina solo guarda cortes de carne.']);
      expect(res.error).toBe('Cocina solo guarda cortes de carne.');
    });

    it('422 con el mensaje de cambio cuenta como conflicto', () => {
      const res = mapIngresoError({ ok: false, status: 422, data: { message: 'Este ingreso ya fue decidido por Ana a las 14:05.' } });
      expect(res.conflict).toBe(true);
    });

    it('sin conexión devuelve un mensaje claro', () => {
      const res = mapIngresoError({ ok: false, status: 0, error: 'Failed to fetch', isNetworkError: true });
      expect(res.isNetworkError).toBe(true);
      expect(res.error).toMatch(/Sin conexión/);
    });
  });

  describe('ajustes de cocina', () => {
    it('lee la bandera de cocina solo carne', async () => {
      apiClient.request.mockResolvedValue(ok({ data: { kitchen_meat_only: true } }));
      const res = await getKitchenSettings();
      expect(apiClient.request).toHaveBeenCalledWith('/restaurant/inventory/kitchen-settings');
      expect(res.data.data.kitchen_meat_only).toBe(true);
    });
  });
});
