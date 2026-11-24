import { describe, it, expect } from 'vitest';
import { pendingBySheet } from '../pendingBySheet';

const sheets = [
  {
    code: 'cocina',
    sections: [
      { name: 'Salsas', items: [{ item_id: 1 }, { item_id: 2 }] },
      { name: 'Otra', items: [{ item_id: 1 }, { item_id: 'raro' }] },
    ],
  },
  { code: 'proteinas_cocina', sections: [{ name: 'Carnes', items: [{ item_id: 3 }] }] },
  { name: 'Sin codigo', sections: [{ name: 'Nada', items: [{ item_id: 1 }] }] },
  null,
];

const items = [{ id: 1 }, { id: 2 }, { id: '3' }, { id: 4 }];

describe('pendingBySheet (Brief 48p, seccion 4b)', () => {
  it('cuenta los insumos del conteo que aun no tienen cantidad', () => {
    expect(pendingBySheet(sheets, items, {})).toEqual({ cocina: 2, proteinas_cocina: 1 });
  });

  it('no cuenta los ya escritos, incluido el cero, y no repite insumos', () => {
    const quantities = {
      1: { counted_quantity: '0' },
      2: { counted_quantity: '' },
      3: { counted_quantity: '4' },
    };

    expect(pendingBySheet(sheets, items, quantities)).toEqual({ cocina: 1, proteinas_cocina: 0 });
  });

  it('ignora planillas sin codigo e insumos que no estan en el conteo', () => {
    expect(pendingBySheet(sheets, [{ id: 4 }], {})).toEqual({ cocina: 0, proteinas_cocina: 0 });
    expect(pendingBySheet([], items, {})).toEqual({});
  });
});
