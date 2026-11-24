import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as apiClient from '../apiClient';
import {
  CONTROL_SHEETS_FORBIDDEN_MESSAGE,
  getByPerson,
  getControlSheets,
  getEntries,
  getSheetDay,
  normalizeControlSheets,
  normalizeSheetDay,
} from '../controlSheetsClient';

describe('controlSheetsClient (Brief 48p, vuelta 1)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('normaliza planillas incompletas sin inventar productos', () => {
    const sheets = normalizeControlSheets([
      {
        id: '3',
        code: 'cocina',
        name: 'Cocina',
        location: 'kitchen',
        sections: [
          { name: 'Salsas', items: [{ item_id: 7, name: 'Tomate', unit: 'kg' }, { name: 'Sin id' }] },
          null,
        ],
      },
      null,
    ]);

    expect(sheets).toHaveLength(1);
    expect(sheets[0]).toMatchObject({ id: 3, code: 'cocina', name: 'Cocina', location: 'kitchen' });
    expect(sheets[0].sections[0].items).toEqual([{ item_id: 7, name: 'Tomate', unit: 'kg' }]);
  });

  it('normaliza el informe del día y deja listas vacías si faltan campos', () => {
    const report = normalizeSheetDay({
      date: '2026-11-24',
      sheets: [
        {
          sheet: { code: 'proteinas_bodega', name: 'Proteínas en bodega', location: 'warehouse' },
          close: { status: 'sin_cierre_configurado', area_con_cierre: false },
          sections: [{ name: 'Cortes', items: [{ item_id: 4, name: 'Lomo', unit: 'kg', estado: 'no_pedido' }] }],
        },
      ],
    });

    expect(report.date).toBe('2026-11-24');
    expect(report.sheets[0].close).toMatchObject({
      status: 'sin_cierre_configurado',
      area_con_cierre: false,
      count_id: null,
      submitted_by: null,
    });
    expect(report.sheets[0].sections[0].items[0]).toMatchObject({
      item_id: 4,
      estado: 'no_pedido',
      ingreso: null,
      anotado: null,
      correcciones: 0,
      sin_detalle_por_linea: false,
    });
    expect(report.sheets[0].sin_anotar).toEqual([]);
    expect(report.sheets[0].no_pedidos).toEqual([]);
    expect(report.sheets[0].desconocidos_count).toBe(0);
  });

  it('un estado desconocido del motor se muestra como sin dato', () => {
    const report = normalizeSheetDay({
      sheets: [{ sections: [{ items: [{ item_id: 1, estado: 'raro' }] }] }],
    });

    expect(report.sheets[0].sections[0].items[0].estado).toBe('desconocido');
  });

  it('consulta las planillas y traduce el 403', async () => {
    vi.spyOn(apiClient, 'request').mockResolvedValueOnce({ ok: true, status: 200, data: { data: [] } });
    const ok = await getControlSheets();
    expect(apiClient.request).toHaveBeenCalledWith('/inventory/control-sheets');
    expect(ok.data).toEqual([]);

    vi.spyOn(apiClient, 'request').mockResolvedValueOnce({ ok: false, status: 403, error: 'Forbidden' });
    const forbidden = await getControlSheets();
    expect(forbidden.ok).toBe(false);
    expect(forbidden.error).toBe(CONTROL_SHEETS_FORBIDDEN_MESSAGE);
  });

  it('consulta el día con la fecha y la planilla elegidas', async () => {
    vi.spyOn(apiClient, 'request').mockResolvedValue({
      ok: true,
      status: 200,
      data: { data: { date: '2026-11-24', sheets: [] }, meta: { sheets: 0 } },
    });

    const res = await getSheetDay('2026-11-24', 'cocina');

    expect(apiClient.request).toHaveBeenCalledWith('/inventory/control-sheets/day?date=2026-11-24&sheet=cocina');
    expect(res.data).toEqual({ date: '2026-11-24', sheets: [] });
    expect(res.meta).toEqual({ sheets: 0 });
  });

  it('rechaza una fecha mal formada sin llamar al motor', async () => {
    const spy = vi.spyOn(apiClient, 'request');
    const res = await getSheetDay('24-11-2026');

    expect(res.ok).toBe(false);
    expect(res.status).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });

  it('normaliza el historial y valida el cierre y el producto', async () => {
    vi.spyOn(apiClient, 'request').mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        data: [{ quantity: '4.000', previous_quantity: '3.000', user: 'Ana', hora: '10:32', channel: 'app', stage: 'correction' }],
        meta: { item: 'Lomo', unit: 'kg', status: 'submitted', total: 1 },
      },
    });

    const res = await getEntries(8, 4);

    expect(apiClient.request).toHaveBeenCalledWith('/inventory/control-sheets/entries?count_id=8&item_id=4');
    expect(res.data[0]).toMatchObject({ quantity: '4.000', previous_quantity: '3.000', user: 'Ana', channel: 'app', stage: 'correction' });
    expect(res.meta.item).toBe('Lomo');

    const invalid = await getEntries(0, 4);
    expect(invalid.ok).toBe(false);
    expect(invalid.status).toBe(400);
  });

  it('pagina lo de una persona y conserva planilla y producto', async () => {
    vi.spyOn(apiClient, 'request').mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        data: [{ quantity: '2.500', item: 'Cebolla', unit: 'kg', planilla: 'cocina', planilla_nombre: 'Cocina', business_date: '2026-11-24', hora: '09:10', channel: 'chat', stage: 'draft' }],
        meta: { current_page: 1, last_page: 2, total: 51 },
      },
    });

    const res = await getByPerson(10, '2026-11-01', '2026-11-24', 1);

    expect(apiClient.request).toHaveBeenCalledWith('/inventory/control-sheets/by-person?user_id=10&from=2026-11-01&to=2026-11-24&page=1');
    expect(res.data[0]).toMatchObject({ item: 'Cebolla', planilla_nombre: 'Cocina', business_date: '2026-11-24' });
    expect(res.meta.last_page).toBe(2);
  });

  it('rechaza un rango mayor a 31 días o invertido', async () => {
    const spy = vi.spyOn(apiClient, 'request');

    const longRange = await getByPerson(10, '2026-10-01', '2026-11-24');
    expect(longRange.ok).toBe(false);
    expect(longRange.error).toBe('El rango de fechas no puede superar los 31 días.');

    const inverted = await getByPerson(10, '2026-11-24', '2026-11-01');
    expect(inverted.ok).toBe(false);
    expect(inverted.error).toBe('La fecha inicial no puede ser posterior a la fecha final.');
    expect(spy).not.toHaveBeenCalled();
  });

  it('propaga los errores de red sin inventar datos', async () => {
    vi.spyOn(apiClient, 'request').mockResolvedValue({ ok: false, status: 0, error: 'Error de conexión', isNetworkError: true });

    const day = await getSheetDay('2026-11-24');
    expect(day).toEqual({ ok: false, status: 0, error: 'Error de conexión', isNetworkError: true });

    const person = await getByPerson(10, '2026-11-01', '2026-11-24');
    expect(person.ok).toBe(false);
    expect(person.isNetworkError).toBe(true);
  });
});
