import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createKitchenMeatArrival,
  fetchKitchenMeatSheet,
  finishKitchenMeatSheet,
  normalizeKitchenMeatSheet,
  parseMissingCuts,
  saveKitchenMeatCount,
  SHEET_FORBIDDEN_MESSAGE,
  toEngineQuantity,
  voidKitchenMeatArrival,
} from '../kitchenMeatSheetClient';
import { request } from '../apiClient';

vi.mock('../apiClient', () => ({
  request: vi.fn(),
}));

const rawSheet = {
  fecha: '2026-12-15',
  cocina: { estado: 'abierta', terminada_por: null, terminada_a_las: null },
  bodega: { estado: 'terminada', terminada_por: 'Ana', terminada_a_las: '23:40' },
  cortes: [
    {
      inventory_item_id: 12,
      grupo: 'RES',
      orden: 1,
      nombre: 'Lomo',
      unidad: 'unidad',
      ayer: { cocina: '26', bodega: '107' },
      llegadas: [
        {
          id: 31,
          portions: '190',
          weight_kg: '56',
          waste_kg: '1.2',
          gramos_por_porcion: 295,
          note: 'Vino con hueso',
          registrado_por: 'Ana',
          hora: '07:12',
          anulada: false,
        },
      ],
      paso_a_cocina: '12',
      existencia: { cocina: '20', bodega: null },
    },
  ],
};

describe('kitchenMeatSheetClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('normaliza la planilla conservando el texto de cada cantidad', () => {
    const sheet = normalizeKitchenMeatSheet(rawSheet);

    expect(sheet.fecha).toBe('2026-12-15');
    expect(sheet.cocina).toEqual({ estado: 'abierta', terminada_por: null, terminada_a_las: null });
    expect(sheet.bodega.estado).toBe('terminada');
    expect(sheet.cortes[0].ayer.cocina).toEqual({ texto: '26', valor: 26 });
    expect(sheet.cortes[0].existencia.bodega).toEqual({ texto: null, valor: null });
    expect(sheet.cortes[0].paso_a_cocina.valor).toBe(12);
    expect(sheet.cortes[0].llegadas[0]).toMatchObject({ id: 31, gramos_por_porcion: 295, anulada: false });
  });

  it('descarta las cifras calculadas por Ualdo aunque el motor las envíe', () => {
    const leaked = JSON.parse(JSON.stringify(rawSheet));
    leaked.cortes[0].ahora = '9.000';
    leaked.cortes[0].en_bodega = '40.000';
    leaked.cortes[0].comandas_ayer = '8.000';
    leaked.esperado = '1.250,00';
    leaked.cortes[0].diferencia = '-3';
    leaked.cortes[0].llegadas[0].en_bodega = '40';

    const sheet = normalizeKitchenMeatSheet(leaked);

    expect(JSON.stringify(sheet)).not.toMatch(/ahora|en_bodega|comandas|esperado|diferencia/);
    expect(Object.keys(sheet.cortes[0]).sort()).toEqual(
      ['ayer', 'existencia', 'grupo', 'inventory_item_id', 'llegadas', 'nombre', 'orden', 'paso_a_cocina', 'unidad'].sort(),
    );
  });

  it('ignora campos desconocidos, estados raros y cortes que no son objetos', () => {
    const sheet = normalizeKitchenMeatSheet({
      fecha: '2026-12-15',
      cocina: { estado: 'borrador' },
      extra: 'x',
      cortes: [null, { inventory_item_id: 13, nombre: 'Vacío', unidad: 'kg', secret: 1 }],
    });

    expect(sheet.cocina.estado).toBe('abierta');
    expect(sheet.extra).toBeUndefined();
    expect(sheet.cortes).toHaveLength(1);
    expect(sheet.cortes[0].secret).toBeUndefined();
    expect(sheet.cortes[0].ayer.cocina.valor).toBeNull();
    expect(sheet.cortes[0].llegadas).toEqual([]);
  });

  it('convierte la coma decimal en punto y quita los ceros de más', () => {
    expect(toEngineQuantity('2,5')).toBe('2.5');
    expect(toEngineQuantity(' 56.00 ')).toBe('56');
    expect(toEngineQuantity('1.250')).toBe('1.25');
    expect(toEngineQuantity('')).toBeNull();
    expect(toEngineQuantity(null)).toBeNull();
    expect(() => toEngineQuantity('1,2,3')).toThrow();
    expect(() => toEngineQuantity('-4')).toThrow();
    expect(() => toEngineQuantity('2.5555')).toThrow();
  });

  it('pide la planilla de una fecha y normaliza la respuesta', async () => {
    request.mockResolvedValue({ ok: true, status: 200, data: { data: rawSheet } });

    const res = await fetchKitchenMeatSheet('2026-12-15');

    expect(request).toHaveBeenCalledWith('/restaurant/kitchen-meat/sheet?date=2026-12-15');
    expect(res.data.cortes[0].nombre).toBe('Lomo');
  });

  it('entrega el mensaje de permiso en 403 sin llamar dos veces', async () => {
    request.mockResolvedValue({ ok: false, status: 403, error: 'Forbidden' });

    const res = await fetchKitchenMeatSheet('2026-12-15');

    expect(res.ok).toBe(false);
    expect(res.error).toBe(SHEET_FORBIDDEN_MESSAGE);
    expect(res.data.cortes).toEqual([]);
  });

  it('rechaza fechas, ubicaciones y líneas inválidas sin tocar la red', async () => {
    await expect(fetchKitchenMeatSheet('15-12-2026')).rejects.toThrow('La fecha debe tener el formato AAAA-MM-DD.');
    await expect(finishKitchenMeatSheet({ date: '2026-12-15', location: 'bar' })).rejects.toThrow();
    await expect(saveKitchenMeatCount({ date: '2026-12-15', location: 'kitchen', lines: [] })).rejects.toThrow();
    await expect(
      saveKitchenMeatCount({ date: '2026-12-15', location: 'kitchen', lines: Array.from({ length: 31 }, (_, i) => ({ inventory_item_id: i + 1, counted_quantity: '1' })) }),
    ).rejects.toThrow();
    await expect(
      saveKitchenMeatCount({ date: '2026-12-15', location: 'kitchen', lines: [{ inventory_item_id: 12, counted_quantity: '9000' }] }),
    ).rejects.toThrow();
    await expect(
      saveKitchenMeatCount({ date: '2026-12-15', location: 'kitchen', lines: [{ counted_quantity: '1' }] }),
    ).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('envía la existencia con coma pasada a punto y devuelve la planilla normalizada', async () => {
    request.mockResolvedValue({ ok: true, status: 200, data: { data: rawSheet } });

    const res = await saveKitchenMeatCount({
      date: '2026-12-15',
      location: 'warehouse',
      lines: [
        { inventory_item_id: 12, counted_quantity: '26' },
        { inventory_item_id: 15, counted_quantity: '2,5' },
      ],
    });

    expect(request).toHaveBeenCalledWith('/restaurant/kitchen-meat/sheet/count', {
      method: 'PUT',
      body: {
        date: '2026-12-15',
        location: 'warehouse',
        lines: [
          { inventory_item_id: 12, counted_quantity: '26' },
          { inventory_item_id: 15, counted_quantity: '2.5' },
        ],
      },
    });
    expect(res.data.cortes[0].inventory_item_id).toBe(12);
  });

  it('termina la planilla con 200 y con 202 devolviendo estado y mensaje', async () => {
    request.mockResolvedValueOnce({ ok: true, status: 200, data: { data: { estado: 'enviada', mensaje: 'Planilla enviada.' } } });
    const sent = await finishKitchenMeatSheet({ date: '2026-12-15', location: 'kitchen' });

    expect(request).toHaveBeenCalledWith('/restaurant/kitchen-meat/sheet/finish', {
      method: 'POST',
      body: { date: '2026-12-15', location: 'kitchen' },
    });
    expect(sent).toMatchObject({ ok: true, status: 200, estado: 'enviada', mensaje: 'Planilla enviada.', faltantes: [] });

    request.mockResolvedValueOnce({
      ok: true,
      status: 202,
      data: { data: { estado: 'terminada', mensaje: 'Listo. Ualdo envía la planilla sola cuando lleguen las ventas de RunFood.' } },
    });
    const waiting = await finishKitchenMeatSheet({ date: '2026-12-15', location: 'kitchen' });

    expect(waiting).toMatchObject({ ok: true, status: 202, estado: 'terminada' });
    expect(waiting.mensaje).toContain('RunFood');
  });

  it('en 422 devuelve el mensaje del motor con los cortes que faltan', async () => {
    request.mockResolvedValue({ ok: false, status: 422, error: 'Falta anotar: Lomo, Vacío.' });

    const res = await finishKitchenMeatSheet({ date: '2026-12-15', location: 'kitchen' });

    expect(res.ok).toBe(false);
    expect(res.mensaje).toBe('Falta anotar: Lomo, Vacío.');
    expect(res.faltantes).toEqual(['Lomo', 'Vacío']);
  });

  it('lee los cortes del mensaje "y N más"', () => {
    expect(parseMissingCuts('Falta anotar: Lomo, Vacío, Picaña y 3 más.')).toEqual(['Lomo', 'Vacío', 'Picaña']);
    expect(parseMissingCuts('Otro error')).toEqual([]);
    expect(parseMissingCuts(null)).toEqual([]);
  });

  it('crea la llegada con client_uuid y solo los campos escritos', async () => {
    request.mockResolvedValue({ ok: true, status: 201, data: { data: { id: 31, portions: '190', corte: 'Lomo' } } });

    const res = await createKitchenMeatArrival({
      clientUuid: 'a1111111-1111-4111-8111-111111111111',
      inventoryItemId: 12,
      portions: '190',
      weightKg: '56',
      wasteKg: '',
      note: '  Vino con hueso ',
    });

    expect(request).toHaveBeenCalledWith('/restaurant/kitchen-meat/arrivals', {
      method: 'POST',
      body: {
        client_uuid: 'a1111111-1111-4111-8111-111111111111',
        inventory_item_id: 12,
        portions: '190',
        weight_kg: '56',
        note: 'Vino con hueso',
      },
    });
    expect(res.status).toBe(201);
    expect(res.data).toMatchObject({ id: 31, corte: 'Lomo', waste_kg: { texto: null, valor: null } });
  });

  it('valida la llegada antes de la red', async () => {
    await expect(createKitchenMeatArrival({ clientUuid: '', inventoryItemId: 12, portions: '10' })).rejects.toThrow();
    await expect(createKitchenMeatArrival({ clientUuid: 'u', inventoryItemId: 0, portions: '10' })).rejects.toThrow();
    await expect(createKitchenMeatArrival({ clientUuid: 'u', inventoryItemId: 12, portions: '' })).rejects.toThrow('Indica cuántas porciones salieron.');
    await expect(createKitchenMeatArrival({ clientUuid: 'u', inventoryItemId: 12, portions: '3000' })).rejects.toThrow();
    await expect(createKitchenMeatArrival({ clientUuid: 'u', inventoryItemId: 12, portions: '10', weightKg: '900' })).rejects.toThrow();
    await expect(createKitchenMeatArrival({ clientUuid: 'u', inventoryItemId: 12, portions: '10', note: 'a'.repeat(201) })).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('anula una llegada con su motivo recortado', async () => {
    request.mockResolvedValue({ ok: true, status: 200, data: { data: { id: 31, anulada: true } } });

    const res = await voidKitchenMeatArrival({ id: 31, reason: '  se contó dos veces  ' });

    expect(request).toHaveBeenCalledWith('/restaurant/kitchen-meat/arrivals/31/void', {
      method: 'POST',
      body: { reason: 'se contó dos veces' },
    });
    expect(res.ok).toBe(true);
  });

  it('exige un motivo largo suficiente y un id válido', async () => {
    await expect(voidKitchenMeatArrival({ id: 31, reason: 'no' })).rejects.toThrow();
    await expect(voidKitchenMeatArrival({ id: 31, reason: 'a'.repeat(201) })).rejects.toThrow();
    await expect(voidKitchenMeatArrival({ id: 0, reason: 'se contó dos veces' })).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });
});
