import { describe, it, expect } from 'vitest';
import {
  attachLineErrors,
  formatDisplayDate,
  formatQuantity,
  formatSignedQuantity,
  formatSinRecetaNotice,
  formatWithdrawalNotice,
  isValidIsoDate,
  resolveBoardDate,
  validateWithdrawalQuantities,
} from '../kitchenMeatHelpers';

const cut = (id, stock) => ({ inventory_item_id: id, nombre: `Corte ${id}`, en_bodega: { texto: `${stock}.000`, valor: stock } });
const qty = (value) => ({ texto: `${value}.000`, valor: value });

describe('kitchenMeatHelpers', () => {
  it('formatea cantidades sin ceros a la derecha y con signo', () => {
    expect(formatQuantity({ texto: '10.000', valor: 10 })).toBe('10');
    expect(formatQuantity({ texto: '2.500', valor: 2.5 })).toBe('2.5');
    expect(formatQuantity({ texto: null, valor: null })).toBe('');
    expect(formatSignedQuantity(qty(3))).toBe('+3');
    expect(formatSignedQuantity(qty(-1))).toBe('-1');
  });

  it('valida fechas y convierte para leer', () => {
    expect(isValidIsoDate('2026-11-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30/11/2026')).toBe(false);
    expect(formatDisplayDate('2026-11-30')).toBe('30/11/2026');
    expect(formatDisplayDate('ayer')).toBe('ayer');
  });

  it('una fecha futura o inválida cae en hoy', () => {
    expect(resolveBoardDate('2026-12-01', '2026-11-30')).toBe('2026-11-30');
    expect(resolveBoardDate('2026-11-28', '2026-11-30')).toBe('2026-11-28');
    expect(resolveBoardDate(null, '2026-11-30')).toBe('2026-11-30');
  });

  it('acepta enteros dentro de lo que hay en bodega e ignora campos vacíos', () => {
    const result = validateWithdrawalQuantities({ 12: '10', 13: '', 14: ' 6 ' }, [cut(12, 40), cut(13, 5), cut(14, 6)]);

    expect(result.lines).toEqual([
      { inventory_item_id: 12, quantity: 10 },
      { inventory_item_id: 14, quantity: 6 },
    ]);
    expect(result.errors).toEqual({});
  });

  it('bloquea 0, decimales, más de 500 y más que en bodega', () => {
    const result = validateWithdrawalQuantities({ 12: '0', 13: '1.5', 14: '501', 15: '11' }, [cut(12, 40), cut(13, 40), cut(14, 600), cut(15, 4)]);

    expect(result.lines).toEqual([]);
    expect(result.errors[12]).toBe('La cantidad debe ser un número entero de 1 a 500.');
    expect(result.errors[13]).toBe('La cantidad debe ser un número entero de 1 a 500.');
    expect(result.errors[14]).toBe('La cantidad debe ser un número entero de 1 a 500.');
    expect(result.errors[15]).toBe('En bodega figuran 4 pedazos.');
  });

  it('arma el texto del retiro hecho y el de platos sin receta', () => {
    expect(formatWithdrawalNotice([{ inventory_item_id: 12, quantity: 10 }, { inventory_item_id: 13, quantity: 6 }], [cut(12, 0), cut(13, 0)]))
      .toBe('Listo. Sacaste de bodega: 10 Corte 12, 6 Corte 13.');
    expect(formatSinRecetaNotice([{ descripcion: 'Lomo saltado', cantidad: qty(2) }, { descripcion: null, codigo: 'P-7', cantidad: { texto: null, valor: null } }]))
      .toBe('Estos platos se vendieron ayer sin receta y su carne no se restó: Lomo saltado (2), P-7.');
  });

  it('une los mensajes 422 del motor con el corte de cada línea', () => {
    const sent = [{ inventory_item_id: 12, quantity: 10 }, { inventory_item_id: 13, quantity: 1 }];
    const result = attachLineErrors(
      [
        { campo: 'lines.0.inventory_item_id', mensajes: ['En bodega figuran 4 pedazos de Lomo.'] },
        { campo: 'note', mensajes: ['La nota no es válida.'] },
      ],
      sent,
    );

    expect(result.byItem.get(12)).toEqual(['En bodega figuran 4 pedazos de Lomo.']);
    expect(result.byItem.has(13)).toBe(false);
    expect(result.general).toEqual(['La nota no es válida.']);
  });
});
