/**
 * Agrupa las filas del conteo como en la planilla de papel (Brief 48p).
 *
 * Recibe las líneas del conteo y las planillas del motor y devuelve las
 * secciones en el orden del papel. Los productos que no están en ninguna
 * planilla van al final, en "Otros". Es una función pura: no inventa filas y,
 * sin planillas, devuelve una sola sección con todo.
 *
 * @param {Array<object>} lines
 * @param {Array<object>} sheets
 * @returns {Array<{ key: string, sheetCode: string|null, sheetName: string|null, name: string, items: Array<object> }>}
 */

export const OTHERS_SECTION_KEY = 'otros';
export const OTHERS_SECTION_NAME = 'Otros';

function normalizeId(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

export function groupBySheet(lines = [], sheets = []) {
  const safeLines = Array.isArray(lines) ? lines.filter((line) => line && typeof line === 'object') : [];
  const lineById = new Map();

  safeLines.forEach((line) => {
    const id = normalizeId(line.id);
    if (id !== null && !lineById.has(id)) lineById.set(id, line);
  });

  const placed = new Set();
  const sections = [];

  (Array.isArray(sheets) ? sheets : []).forEach((sheet, sheetIndex) => {
    if (!sheet || typeof sheet !== 'object') return;

    const sheetCode = typeof sheet.code === 'string' && sheet.code ? sheet.code : null;
    const sheetName = typeof sheet.name === 'string' && sheet.name ? sheet.name : null;
    const sheetSections = Array.isArray(sheet.sections) ? sheet.sections : [];

    sheetSections.forEach((section, sectionIndex) => {
      const items = [];
      const sectionItems = Array.isArray(section?.items) ? section.items : [];

      sectionItems.forEach((sheetItem) => {
        const id = normalizeId(sheetItem?.item_id);
        if (id === null || placed.has(id)) return;

        const line = lineById.get(id);
        if (!line) return;

        placed.add(id);
        items.push(line);
      });

      if (items.length === 0) return;

      sections.push({
        key: `${sheetCode || `planilla-${sheetIndex}`}:${sectionIndex}`,
        sheetCode,
        sheetName,
        name: typeof section?.name === 'string' && section.name ? section.name : 'Sin sección',
        items,
      });
    });
  });

  const seen = new Set();
  const others = safeLines.filter((line) => {
    const id = normalizeId(line.id);
    if (id !== null) {
      if (seen.has(id)) return false;
      seen.add(id);
    }
    return id === null || !placed.has(id);
  });

  if (others.length > 0) {
    sections.push({
      key: OTHERS_SECTION_KEY,
      sheetCode: null,
      sheetName: null,
      name: OTHERS_SECTION_NAME,
      items: others,
    });
  }

  return sections;
}
