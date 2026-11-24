import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as apiClient from '../apiClient';
import {
  RUNFOOD_ADJUSTMENTS_FORBIDDEN_MESSAGE,
  downloadAdjustmentCsv,
  getAdjustmentSheet,
  markApplied,
  normalizeAdjustmentLine,
  normalizeAdjustmentSheet,
  saveAdjustmentSheet,
} from '../runfoodAdjustmentsClient';

const liveSheet = {
  id: null,
  guardada: false,
  fecha: '2026-11-24',
  estado: 'lista',
  motivo: null,
  momento_cierre: '2026-11-24T23:05:00-05:00',
  foto_captured_at: '2026-11-24T23:00:00-05:00',
  foto_last_seen_at: '2026-11-24T23:04:00-05:00',
  lineas: [
    {
      runfood_articulo_id: '11',
      codigo: 'A-11',
      descripcion: 'Lomo fino',
      inventory_item_id: 7,
      nombre: 'Lomo fino',
      unidad: 'kg',
      factor: '1.0000',
      ualdo: '3.5000',
      runfood: '2.0000',
      debe_quedar: '3.5000',
      ajuste: '-1.5000',
      sentido: 'bajar',
      aplicado: false,
    },
  ],
  revisar_a_mano: [
    {
      inventory_item_id: 9,
      nombre: 'Queso',
      unidad: 'kg',
      articulos: [{ runfood_articulo_id: 21, codigo: 'Q-1', descripcion: 'Queso mozzarella' }],
    },
  ],
  sin_mapeo: [{ runfood_articulo_id: 31, codigo: 'X-1', descripcion: 'Artículo suelto', existencia: '4.0000' }],
  negativos_en_runfood: 2,
  areas_pendientes: [],
  snapshot_id: 55,
};

describe('runfoodAdjustmentsClient (Brief 48p, vuelta 2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('normaliza la hoja en vivo sin inventar cantidades ni nombres', () => {
    const sheet = normalizeAdjustmentSheet(liveSheet);

    expect(sheet).toMatchObject({
      id: null,
      guardada: false,
      fecha: '2026-11-24',
      estado: 'lista',
      negativos_en_runfood: 2,
      snapshot_id: 55,
    });
    expect(sheet.lineas[0]).toMatchObject({
      runfood_articulo_id: 11,
      codigo: 'A-11',
      inventory_item_id: 7,
      debe_quedar: '3.5000',
      sentido: 'bajar',
      aplicado: false,
      resultado: null,
    });
    expect(sheet.revisar_a_mano[0].articulos[0]).toMatchObject({ runfood_articulo_id: 21, codigo: 'Q-1' });
    expect(sheet.sin_mapeo[0]).toMatchObject({ runfood_articulo_id: 31, existencia: '4.0000' });
  });

  it('deja vacíos los campos que el motor no manda', () => {
    const sheet = normalizeAdjustmentSheet({ estado: 'raro', lineas: [null], areas_pendientes: 'Cocina' });

    expect(sheet.guardada).toBe(false);
    expect(sheet.estado).toBeNull();
    expect(sheet.lineas).toEqual([]);
    expect(sheet.areas_pendientes).toEqual([]);
    expect(sheet.verificacion).toEqual({
      verificada: false,
      snapshot_id: null,
      sin_cambio: 0,
      distinto: 0,
      faltan: 0,
    });
  });

  it('no inventa sentido, resultado ni aplicado cuando vienen raros', () => {
    const line = normalizeAdjustmentLine({
      runfood_articulo_id: 0,
      sentido: 'subir_y_bajar',
      resultado: 'otro',
      aplicado: 'no',
      runfood: '',
    });

    expect(line.runfood_articulo_id).toBeNull();
    expect(line.sentido).toBeNull();
    expect(line.resultado).toBeNull();
    expect(line.aplicado).toBeNull();
    expect(line.runfood).toBeNull();
  });

  it('normaliza una hoja guardada con su verificación', () => {
    const sheet = normalizeAdjustmentSheet({
      id: 4,
      guardada: true,
      estado: 'pasada',
      marcada_el: '2026-11-24T23:10:00-05:00',
      lineas: [{ runfood_articulo_id: 11, resultado: 'distinto', runfood_despues: '2.5000' }],
      verificacion: { verificada: false, sin_cambio: 2, distinto: 1, faltan: 0 },
    });

    expect(sheet.id).toBe(4);
    expect(sheet.guardada).toBe(true);
    expect(sheet.estado).toBe('pasada');
    expect(sheet.lineas[0].resultado).toBe('distinto');
    expect(sheet.lineas[0].runfood_despues).toBe('2.5000');
    expect(sheet.verificacion.distinto).toBe(1);
  });

  it('rechaza una fecha mal formada sin llamar al motor', async () => {
    const request = vi.spyOn(apiClient, 'request');

    const res = await getAdjustmentSheet('24-11-2026');

    expect(res).toMatchObject({ ok: false, status: 400 });
    expect(request).not.toHaveBeenCalled();
  });

  it('consulta la hoja de una fecha y traduce el 403', async () => {
    const request = vi.spyOn(apiClient, 'request').mockResolvedValueOnce({
      ok: true,
      status: 200,
      data: { data: liveSheet, meta: { fecha: '2026-11-24' } },
    });

    const res = await getAdjustmentSheet('2026-11-24');

    expect(request).toHaveBeenCalledWith('/inventory/runfood-adjustments?date=2026-11-24');
    expect(res.ok).toBe(true);
    expect(res.data.estado).toBe('lista');
    expect(res.meta.fecha).toBe('2026-11-24');

    request.mockResolvedValueOnce({ ok: false, status: 403, error: 'Forbidden' });
    const forbidden = await getAdjustmentSheet('2026-11-24');
    expect(forbidden).toMatchObject({ ok: false, status: 403, error: RUNFOOD_ADJUSTMENTS_FORBIDDEN_MESSAGE });
  });

  it('guarda la hoja con la fecha elegida', async () => {
    const request = vi.spyOn(apiClient, 'request').mockResolvedValueOnce({
      ok: true,
      status: 201,
      data: { data: { ...liveSheet, id: 8, guardada: true, estado: 'abierta' } },
    });

    const res = await saveAdjustmentSheet('2026-11-24');

    expect(request).toHaveBeenCalledWith('/inventory/runfood-adjustments', {
      method: 'POST',
      body: { date: '2026-11-24' },
    });
    expect(res.data).toMatchObject({ id: 8, guardada: true, estado: 'abierta' });
  });

  it('devuelve el 422 del motor al guardar cuando la hoja no está lista', async () => {
    vi.spyOn(apiClient, 'request').mockResolvedValueOnce({
      ok: false,
      status: 422,
      error: 'La hoja todavía no está lista.',
    });

    const res = await saveAdjustmentSheet('2026-11-24');

    expect(res).toMatchObject({ ok: false, status: 422, error: 'La hoja todavía no está lista.' });
  });

  it('marca como pasada solo con un id válido', async () => {
    const request = vi.spyOn(apiClient, 'request');

    const invalid = await markApplied('abc');
    expect(invalid).toMatchObject({ ok: false, status: 400 });
    expect(request).not.toHaveBeenCalled();

    request.mockResolvedValueOnce({
      ok: true,
      status: 200,
      data: { data: { ...liveSheet, id: 8, guardada: true, estado: 'pasada' } },
    });

    const res = await markApplied(8);
    expect(request).toHaveBeenCalledWith('/inventory/runfood-adjustments/8/mark-applied', { method: 'POST' });
    expect(res.data.estado).toBe('pasada');
  });

  it('descarga el CSV como blob y traduce el 403', async () => {
    const requestBlob = vi.spyOn(apiClient, 'requestBlob');

    const invalid = await downloadAdjustmentCsv(0);
    expect(invalid).toMatchObject({ ok: false, status: 400 });
    expect(requestBlob).not.toHaveBeenCalled();

    const blob = new Blob(['codigo'], { type: 'text/csv' });
    requestBlob.mockResolvedValueOnce({ ok: true, status: 200, blob });
    const res = await downloadAdjustmentCsv(8);
    expect(requestBlob).toHaveBeenCalledWith('/inventory/runfood-adjustments/8.csv');
    expect(res.blob).toBe(blob);

    requestBlob.mockResolvedValueOnce({ ok: false, status: 403 });
    const forbidden = await downloadAdjustmentCsv(8);
    expect(forbidden.error).toBe(RUNFOOD_ADJUSTMENTS_FORBIDDEN_MESSAGE);
  });
});
