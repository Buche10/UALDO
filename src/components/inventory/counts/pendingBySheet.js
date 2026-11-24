/**
 * Productos sin contar por planilla (Brief 48p, sección 4b).
 *
 * Usa las cantidades que ya tiene la pantalla del conteo: no pide nada al
 * motor. Solo cuenta los insumos que existen en el conteo y están en la
 * planilla; los que no están en ninguna planilla no se atribuyen.
 *
 * @param {Array<object>} sheets Planillas del área.
 * @param {Array<object>} items Insumos del conteo.
 * @param {object} quantities Cantidades ya escritas, por id de insumo.
 * @returns {Record<string, number>}
 */
export function pendingBySheet(sheets = [], items = [], quantities = {}) {
  const presentIds = new Set(
    (Array.isArray(items) ? items : [])
      .map((item) => Number(item?.id))
      .filter((id) => Number.isInteger(id) && id > 0)
  );

  const result = {};

  (Array.isArray(sheets) ? sheets : []).forEach((sheet) => {
    const code = typeof sheet?.code === 'string' && sheet.code ? sheet.code : null;
    if (!code) return;

    const counted = new Set();
    let pending = 0;

    (Array.isArray(sheet.sections) ? sheet.sections : []).forEach((section) => {
      (Array.isArray(section?.items) ? section.items : []).forEach((sheetItem) => {
        const id = Number(sheetItem?.item_id);
        if (!Number.isInteger(id) || id <= 0) return;
        if (!presentIds.has(id) || counted.has(id)) return;

        counted.add(id);
        const value = quantities?.[id]?.counted_quantity;
        if (value === null || value === undefined || String(value).trim() === '') pending += 1;
      });
    });

    result[code] = pending;
  });

  return result;
}
