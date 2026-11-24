import { describe, it, expect } from 'vitest';
import { groupBySheet, OTHERS_SECTION_NAME } from '../groupBySheet';

const lines = [
  { id: 1, name: 'Lomo', unit: 'kg' },
  { id: 2, name: 'Tomate', unit: 'kg' },
  { id: 3, name: 'Cebolla', unit: 'kg' },
  { id: 4, name: 'Postre de la casa', unit: 'und' },
];

const sheets = [
  {
    code: 'proteinas_cocina',
    name: 'Proteínas en cocina',
    sections: [
      { name: 'Reses', items: [{ item_id: 3 }, { item_id: 1 }] },
      { name: 'Verduras', items: [{ item_id: 2 }] },
    ],
  },
  {
    code: 'colas_postres',
    name: 'Colas y postres',
    sections: [{ name: 'Postres', items: [{ item_id: 4 }] }],
  },
];

describe('groupBySheet', () => {
  it('ordena por planilla y sección, como en el papel', () => {
    const sections = groupBySheet(lines, sheets);

    expect(sections.map((section) => section.name)).toEqual(['Reses', 'Verduras', 'Postres']);
    expect(sections.map((section) => section.sheetCode)).toEqual(['proteinas_cocina', 'proteinas_cocina', 'colas_postres']);
    expect(sections[0].items.map((item) => item.name)).toEqual(['Cebolla', 'Lomo']);
  });

  it('deja al final, en Otros, los productos que no están en ninguna planilla', () => {
    const sections = groupBySheet(lines, [sheets[0]]);

    expect(sections[sections.length - 1].name).toBe(OTHERS_SECTION_NAME);
    expect(sections[sections.length - 1].items.map((item) => item.name)).toEqual(['Postre de la casa']);
  });

  it('sin planillas devuelve una sola sección con todo', () => {
    const sections = groupBySheet(lines, []);

    expect(sections).toHaveLength(1);
    expect(sections[0].name).toBe(OTHERS_SECTION_NAME);
    expect(sections[0].items).toHaveLength(4);
  });

  it('no inventa filas que no estén en el conteo ni repite productos', () => {
    const sections = groupBySheet([{ id: 1, name: 'Lomo' }], sheets);
    const items = sections.flatMap((section) => section.items);

    expect(items).toHaveLength(1);
    expect(items[0].name).toBe('Lomo');
  });

  it('tolera planillas incompletas sin lanzar errores', () => {
    const sections = groupBySheet(lines, [
      { code: null, name: null, sections: [{ name: null, items: [{ item_id: null }, { item_id: 99 }] }] },
      null,
    ]);

    expect(sections).toHaveLength(1);
    expect(sections[0].name).toBe(OTHERS_SECTION_NAME);
  });
});
