import { describe, it, expect } from 'vitest';
import {
  arrivalDetails,
  arrivalNotice,
  changedLines,
  engineQuantity,
  existenceErrors,
  gramsHint,
  gramsPerPortion,
  groupSheetCuts,
  hasPendingChanges,
  integerOnlyCut,
  isWeightCut,
  lineBatches,
  portionWord,
  stateLine,
  validateExistence,
} from '../kitchenSheetHelpers';
import { resolveSheetDate } from '../../kitchenMeatHelpers';

const qty = (texto, valor) => ({ texto, valor });
const lomo = { inventory_item_id: 12, nombre: 'Lomo', unidad: 'unidad', grupo: 'RES', orden: 2, existencia: { cocina: qty('20.000', 20), bodega: null } };
const picana = { inventory_item_id: 15, nombre: 'Picaña', unidad: 'kg', grupo: 'CERDO', orden: 1, existencia: { cocina: null, bodega: qty('4.000', 4) } };

describe('kitchenSheetHelpers', () => {
  it('distingue un corte en kg de uno en pedazos', () => {
    expect(isWeightCut(lomo)).toBe(false);
    expect(isWeightCut(picana)).toBe(true);
    expect(integerOnlyCut(lomo)).toBe(true);
    expect(portionWord(picana)).toBe('kg');
    expect(portionWord(lomo)).toBe('porciones');
  });

  it('valida la existencia según la unidad del corte', () => {
    expect(validateExistence('', lomo)).toBeNull();
    expect(validateExistence('18', lomo)).toBeNull();
    expect(validateExistence('18,5', lomo)).toBe('Anota un número entero.');
    expect(validateExistence('-3', lomo)).toBe('Anota un número entero.');
    expect(validateExistence('6000', lomo)).toBe('El tope es 5000.');
    expect(validateExistence('4.25', picana)).toBeNull();
    expect(validateExistence('4.259', picana)).toBeNull();
    expect(validateExistence('4,2590', picana)).toBe('Anota un número de hasta 3 decimales.');
    expect(validateExistence('6000', picana)).toBe('El tope es 5000.');
  });

  it('devuelve la cantidad del motor tal como está escrita', () => {
    expect(engineQuantity(lomo, 'kitchen')).toBe('20');
    expect(engineQuantity(lomo, 'warehouse')).toBe('');
    expect(engineQuantity(picana, 'warehouse')).toBe('4');
  });

  it('solo manda lo que la cocina cambió', () => {
    const drafts = { kitchen: { 12: '18', 15: '20' }, warehouse: { 15: '4' } };

    expect(changedLines([lomo, picana], drafts, 'kitchen')).toEqual([
      { inventory_item_id: 12, counted_quantity: '18' },
      { inventory_item_id: 15, counted_quantity: '20' },
    ]);
    expect(changedLines([lomo, picana], drafts, 'warehouse')).toEqual([]);
    expect(changedLines([lomo], { kitchen: { 12: '20' } }, 'kitchen')).toEqual([]);
    expect(changedLines([lomo], { kitchen: { 12: ' 18 ' } }, 'kitchen')).toEqual([
      { inventory_item_id: 12, counted_quantity: '18' },
    ]);
    expect(hasPendingChanges([lomo, picana], drafts)).toBe(true);
    expect(hasPendingChanges([lomo, picana], drafts, 'warehouse')).toBe(false);
    expect(hasPendingChanges([], {})).toBe(false);
  });

  it('un campo vacío no es una línea ni un cambio pendiente (Brief 71p_fix)', () => {
    const drafts = { kitchen: { 12: '', 15: '   ' } };

    expect(changedLines([lomo, picana], drafts, 'kitchen')).toEqual([]);
    expect(hasPendingChanges([lomo, picana], drafts)).toBe(false);
  });

  it('junta los errores de lo escrito en una ubicación', () => {
    const drafts = { kitchen: { 12: 'abc', 15: '2,5' }, warehouse: { 12: '3' } };

    expect(existenceErrors([lomo, picana], drafts, 'kitchen')).toEqual({ 'kitchen:12': 'Anota un número entero.' });
    expect(existenceErrors([lomo, picana], drafts, 'warehouse')).toEqual({});
    expect(existenceErrors([lomo], { kitchen: { 12: '' } }, 'kitchen')).toEqual({});
  });

  it('corta las líneas en tandas de 30', () => {
    const lines = Array.from({ length: 35 }, (_, i) => ({ inventory_item_id: i }));

    expect(lineBatches(lines).map((batch) => batch.length)).toEqual([30, 5]);
    expect(lineBatches([])).toEqual([]);
    expect(lineBatches(lines, 2).length).toBe(18);
  });

  it('agrupa por grupo en el orden del papel y sin grupo cae en OTROS', () => {
    const otros = { inventory_item_id: 20, nombre: 'Chorizo', unidad: 'unidad', orden: 1 };

    const groups = groupSheetCuts([picana, lomo, { ...lomo, inventory_item_id: 13, nombre: 'Vacío', orden: 1 }, otros]);

    expect(groups.map((group) => group.grupo)).toEqual(['CERDO', 'RES', 'OTROS']);
    expect(groups[1].cortes.map((cut) => cut.nombre)).toEqual(['Vacío', 'Lomo']);
    expect(groupSheetCuts(null)).toEqual([]);
  });

  it('calcula los gramos por porción de lo que se está escribiendo', () => {
    expect(gramsPerPortion({ portions: '190', weightKg: '56' })).toBe(295);
    expect(gramsPerPortion({ portions: '190', weightKg: '56,000' })).toBe(295);
    expect(gramsPerPortion({ portions: '', weightKg: '56' })).toBeNull();
    expect(gramsPerPortion({ portions: '190', weightKg: '' })).toBeNull();
    expect(gramsPerPortion({ portions: '0', weightKg: '56' })).toBeNull();
    expect(gramsHint(lomo, { portions: '190', weightKg: '56' })).toBe('Sale a unos 295 g por porción');
    expect(gramsHint(picana, { portions: '190', weightKg: '56' })).toBeNull();
  });

  it('redacta la línea de estado de cada ubicación', () => {
    expect(stateLine('Cocina', { estado: 'abierta' })).toBe('Cocina: abierta');
    expect(stateLine('Cocina', { estado: 'enviada' })).toBe('Cocina: enviada');
    expect(stateLine('Cocina', { estado: 'validada' })).toBe('Cocina: validada');
    expect(stateLine('Cocina', null)).toBe('Cocina: abierta');
    expect(stateLine('Bodega', { estado: 'terminada', terminada_por: 'Ana', terminada_a_las: '23:40' }))
      .toBe('Bodega: terminada por Ana a las 23:40, esperando las ventas de RunFood');
    expect(stateLine('Bodega', { estado: 'terminada' })).toBe('Bodega: terminada, esperando las ventas de RunFood');
  });

  it('avisa la llegada y describe cada línea', () => {
    expect(arrivalNotice({ portions: qty('190', 190), cut: lomo })).toBe('Llegada registrada: 190 Lomo.');
    expect(arrivalNotice({ portions: qty('3', 3), cut: null })).toBe('Llegada registrada: 3 Corte.');
    expect(arrivalNotice({ portions: null, cut: lomo })).toBe('Llegada registrada: Lomo.');
    expect(arrivalDetails(
      { portions: qty('190', 190), weight_kg: qty('56', 56), waste_kg: qty('1.2', 1.2), gramos_por_porcion: 295 },
      lomo,
    )).toEqual(['190 porciones', '56 kg', 'merma 1.2 kg', '295 g por porción']);
    expect(arrivalDetails({ portions: qty('4', 4), weight_kg: null, waste_kg: null, gramos_por_porcion: null }, picana))
      .toEqual(['4 kg']);
  });

  it('la planilla solo acepta hoy y ayer', () => {
    expect(resolveSheetDate('2026-12-14', '2026-12-14')).toBe('2026-12-14');
    expect(resolveSheetDate('2026-12-13', '2026-12-14')).toBe('2026-12-13');
    expect(resolveSheetDate('2026-12-12', '2026-12-14')).toBe('2026-12-14');
    expect(resolveSheetDate('14-12-2026', '2026-12-14')).toBe('2026-12-14');
    expect(resolveSheetDate(null, '2026-12-14')).toBe('2026-12-14');
    expect(resolveSheetDate('2026-12-14', '')).toBe('');
    expect(resolveSheetDate('2025-12-31', '2026-01-01')).toBe('2025-12-31');
    expect(resolveSheetDate('2026-01-02', '2026-01-01')).toBe('2026-01-01');
  });
});
