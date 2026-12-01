import { describe, it, expect } from 'vitest';
import { ABILITIES } from '../../../services/permissions';
import {
  annotatorText,
  areaText,
  countText,
  eventMoment,
  eventText,
  formatShortDate,
  origenLabel,
  quantityText,
  runfoodText,
  statusLabel,
} from '../ingresoText';
import { annotatableAreas, initialArea, offeredItems, origenOptions } from '../ingresoHelpers';

const user = (role, abilities, area = undefined) => ({ id: 1, capabilities: { role, abilities, area } });

describe('ingresoText (Brief 63p)', () => {
  it('traduce estados, origenes y areas sin inventar datos', () => {
    expect(statusLabel('pendiente')).toBe('Pendiente');
    expect(statusLabel('otro')).toBe('Sin estado');
    expect(origenLabel('traslado')).toBe('Traslado desde bodega');
    expect(origenLabel('x')).toBeNull();
    expect(areaText('lounge')).toBe('Salón');
    expect(quantityText({ quantity: '2.5', insumo: { unidad: 'kg' } })).toBe('2,5 kg');
    expect(quantityText({})).toBe('Sin dato');
    expect(formatShortDate('2026-12-01')).toBe('01/12/2026');
    expect(formatShortDate('')).toBe('');
  });

  it('dice quién anotó, con cargo, fecha y hora, o que no hay datos', () => {
    const base = { anotado_el: '2026-12-01', anotado_a: '10:30' };
    expect(annotatorText({ ...base, anotado_por: { nombre: 'Ana', cargo: 'Jefe de cocina' } })).toBe('Ana · Jefe de cocina · 01/12/2026 10:30');
    expect(annotatorText({ ...base, anotado_por: null })).toBe('Sin datos · 01/12/2026 10:30');
    expect(annotatorText({ anotado_por: { nombre: 'Ana' } })).toBe('Ana');
  });

  it('describe los eventos en el tono del brief', () => {
    expect(eventText({ evento: 'creado' })).toBe('Anotado');
    expect(eventText({ evento: 'corregido', datos: { before: { quantity: '3' }, after: { quantity: '5' } } })).toBe('Corregido (de 3 a 5)');
    expect(eventText({ evento: 'corregido', datos: { before: { quantity: '3' }, after: { quantity: '3' } } })).toBe('Corregido');
    expect(eventText({ evento: 'aceptado', quien: { nombre: 'Ana' }, hora: '14:05' })).toBe('Aceptado por Ana a las 14:05');
    expect(eventText({ evento: 'rechazado', datos: { reason: 'no llegó' } })).toBe('Rechazado: no llegó');
    expect(eventText({ evento: 'anulado', quien: { nombre: 'Ana' } })).toBe('Anulado por Ana');
    expect(eventText({ evento: 'desconocido' })).toBeNull();
    expect(eventMoment({ fecha: '2026-12-01', hora: '14:05' })).toBe('01/12/2026 14:05');
  });

  it('da el estado en RunFood y nada cuando no aplica', () => {
    expect(runfoodText({ status: 'aceptado', runfood: 'pendiente' })).toBe('Se pasará a RunFood');
    expect(runfoodText({ status: 'aceptado', runfood: 'sin_mapeo' })).toBe('Sin artículo en RunFood: revisa el mapeo');
    expect(runfoodText({ status: 'aceptado', origen: 'traslado', runfood: null })).toBe('Traslado interno: no va a RunFood');
    expect(runfoodText({ status: 'rechazado', runfood: 'pendiente' })).toBeNull();
    expect(runfoodText({ status: 'anulado' })).toBeNull();
    expect(runfoodText({ status: 'aceptado', runfood: 'otro' })).toBeNull();
    expect(countText(1, 'ingreso', 'ingresos')).toBe('1 ingreso');
    expect(countText(3, 'ingreso', 'ingresos')).toBe('3 ingresos');
  });
});

describe('ingresoHelpers (Brief 63p)', () => {
  it('quien aprueba anota en las tres áreas', () => {
    expect(annotatableAreas(user('owner', [ABILITIES.INVENTORY_INGRESOS_APPROVE]))).toEqual(['warehouse', 'kitchen', 'lounge']);
  });

  it('un jefe anota en su área y donde tiene permiso de conteo', () => {
    const head = user('kitchen_head', [ABILITIES.INVENTORY_COUNT_LOUNGE], 'kitchen');
    expect(annotatableAreas(head)).toEqual(['kitchen', 'lounge']);
    expect(annotatableAreas(user('lounge_head', [], 'lounge'))).toEqual(['lounge']);
    expect(initialArea(['lounge'])).toBe('lounge');
    expect(initialArea(['warehouse', 'kitchen', 'lounge'])).toBe('kitchen');
    expect(initialArea(['warehouse'])).toBe('warehouse');
  });

  it('sin área anota en bodega y en el área por defecto; sin ninguna, el motor decide', () => {
    expect(annotatableAreas(user('admin', []))).toEqual(['warehouse', 'kitchen']);
    expect(annotatableAreas(null)).toEqual(['warehouse', 'kitchen']);
    expect(annotatableAreas(user('other', [], 'otro'))).toEqual(['warehouse', 'kitchen', 'lounge']);
  });

  it('el traslado no llega a bodega y, con cocina solo carne, tampoco a cocina', () => {
    expect(origenOptions('warehouse', false).map((option) => option.value)).toEqual(['compra', 'otro']);
    expect(origenOptions('kitchen', true).map((option) => option.value)).toEqual(['compra', 'otro']);
    expect(origenOptions('kitchen', false).map((option) => option.value)).toEqual(['compra', 'traslado', 'otro']);
    expect(origenOptions('kitchen', null).map((option) => option.value)).toEqual(['compra', 'traslado', 'otro']);
  });

  it('con cocina solo carne, cocina no ofrece insumos con lote', () => {
    const items = [{ id: 1, requires_lot: true }, { id: 2, requires_lot: false }];
    expect(offeredItems(items, 'kitchen', true)).toEqual([{ id: 2, requires_lot: false }]);
    expect(offeredItems(items, 'kitchen', false)).toHaveLength(2);
    expect(offeredItems(items, 'kitchen', null)).toHaveLength(2);
    expect(offeredItems(items, 'lounge', true)).toHaveLength(2);
    expect(offeredItems(null, 'kitchen', true)).toEqual([]);
  });
});
