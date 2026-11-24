/**
 * Normalizadores puros de planillas de control (Brief 48p, vuelta 1).
 * Si el motor omite un campo, devuelven null o una lista vacía, nunca un
 * nombre ni una cantidad inventada.
 */

export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const ITEM_ESTADOS = new Set(['anotado', 'falto', 'no_pedido', 'desconocido']);

const text = (value) => (typeof value === 'string' && value.trim() !== '' ? value : null);
export const positiveInt = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
};
const quantity = (value) => (value === null || value === undefined || value === '' ? null : String(value));
const objects = (value) => (Array.isArray(value) ? value.filter((row) => row && typeof row === 'object') : []);
const nonNegativeInt = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : 0;
};

function normalizePendingRow(row) {
  return {
    item_id: positiveInt(row.item_id),
    name: text(row.name),
    section: text(row.section),
  };
}

export function normalizeSheetItem(row) {
  const itemId = positiveInt(row.item_id);
  if (itemId === null) return null;

  return {
    item_id: itemId,
    name: text(row.name),
    unit: text(row.unit),
    estado: ITEM_ESTADOS.has(row.estado) ? row.estado : 'desconocido',
    ingreso: quantity(row.ingreso),
    anotado: quantity(row.anotado),
    sistema: quantity(row.sistema),
    diferencia: quantity(row.diferencia),
    anotado_por: text(row.anotado_por),
    anotado_a: text(row.anotado_a),
    correcciones: nonNegativeInt(row.correcciones),
    sin_detalle_por_linea: row.sin_detalle_por_linea === true,
  };
}

function normalizeSections(sections) {
  return objects(sections).map((section) => ({
    name: text(section.name) || '',
    items: objects(section.items).map(normalizeSheetItem).filter(Boolean),
  }));
}

/** Planillas activas con secciones y productos en el orden del motor. */
export function normalizeControlSheets(raw) {
  return objects(raw).map((sheet) => ({
    id: positiveInt(sheet.id),
    code: text(sheet.code),
    name: text(sheet.name),
    location: text(sheet.location),
    location_label: text(sheet.location_label),
    position: Number.isInteger(Number(sheet.position)) ? Number(sheet.position) : 0,
    active: sheet.active !== false,
    sections: objects(sheet.sections).map((section) => ({
      name: text(section.name) || '',
      items: objects(section.items)
        .map((item) => {
          const itemId = positiveInt(item.item_id);
          return itemId === null ? null : { item_id: itemId, name: text(item.name), unit: text(item.unit) };
        })
        .filter(Boolean),
    })),
  }));
}

function normalizeClose(row) {
  const close = row && typeof row === 'object' ? row : {};

  return {
    count_id: positiveInt(close.count_id),
    status: text(close.status) || 'sin_cierre',
    area_con_cierre: close.area_con_cierre !== false,
    submitted_by: text(close.submitted_by),
    validated_by: text(close.validated_by),
    sin_detalle_por_linea: close.sin_detalle_por_linea === true,
  };
}

function normalizeCorrection(row) {
  return {
    item: text(row.item),
    planilla: text(row.planilla),
    de: quantity(row.de),
    a: quantity(row.a),
    quien: text(row.quien),
    hora: text(row.hora),
    canal: text(row.canal),
    etapa: text(row.etapa),
  };
}

/** Informe del día: una entrada por planilla, con su cierre y sus secciones. */
export function normalizeSheetDay(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};

  return {
    date: text(source.date),
    sheets: objects(source.sheets).map((row) => {
      const sheet = row.sheet && typeof row.sheet === 'object' ? row.sheet : {};

      return {
        sheet: {
          code: text(sheet.code),
          name: text(sheet.name),
          location: text(sheet.location),
          location_label: text(sheet.location_label),
        },
        close: normalizeClose(row.close),
        sections: normalizeSections(row.sections),
        anotados_count: nonNegativeInt(row.anotados_count),
        sin_anotar_count: nonNegativeInt(row.sin_anotar_count),
        sin_anotar: objects(row.sin_anotar).map(normalizePendingRow),
        no_pedidos_count: nonNegativeInt(row.no_pedidos_count),
        no_pedidos: objects(row.no_pedidos).map(normalizePendingRow),
        desconocidos_count: nonNegativeInt(row.desconocidos_count),
        correcciones: objects(row.correcciones).map(normalizeCorrection),
        correcciones_count: nonNegativeInt(row.correcciones_count),
      };
    }),
  };
}

/** Historial de un producto en un cierre. */
export function normalizeEntries(raw) {
  return objects(raw).map((entry) => ({
    quantity: quantity(entry.quantity),
    previous_quantity: quantity(entry.previous_quantity),
    user: text(entry.user),
    at: text(entry.at),
    date: text(entry.date),
    hora: text(entry.hora),
    channel: text(entry.channel),
    stage: text(entry.stage),
  }));
}

/** Lo que anotó una persona, con la planilla y el producto de cada entrada. */
export function normalizePersonEntries(raw) {
  return objects(raw).map((entry) => ({
    ...normalizeEntries([entry])[0],
    planilla: text(entry.planilla),
    planilla_nombre: text(entry.planilla_nombre),
    ubicacion: text(entry.ubicacion),
    item: text(entry.item),
    unit: text(entry.unit),
    business_date: text(entry.business_date),
  }));
}
