import { request } from './apiClient';

/**
 * Cliente de la comparación diaria contra RunFood (Brief 65p).
 * Contrato: Brief 65 del motor.
 */

export const RUNFOOD_COMPARISON_PATH = '/inventory/daily-close/runfood-comparison';
export const RUNFOOD_COMPARISON_FORBIDDEN_MESSAGE = 'No tienes permiso para ver las diferencias con RunFood.';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ESTADOS = new Set(['sin_foto', 'abierta', 'decidida']);
const SENTIDOS = new Set(['sobra', 'falta']);
const DECISIONS = new Set(['aceptada', 'reconteo']);

const text = (value) => (typeof value === 'string' && value.trim() !== '' ? value : null);
const quantity = (value) => (value === null || value === undefined || value === '' ? null : String(value));
const positiveInt = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
};
const nonNegativeInt = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : 0;
};
const objects = (value) => (Array.isArray(value) ? value.filter((row) => row && typeof row === 'object') : []);

function assertValidDate(date) {
  if (typeof date !== 'string' || !DATE_REGEX.test(date)) {
    throw new Error('La fecha debe tener el formato AAAA-MM-DD.');
  }
}

function assertPositiveId(id, label) {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(`El identificador de ${label} no es válido.`);
  }
}

function normalizeArea(row) {
  return {
    location: text(row.location),
    counted_quantity: quantity(row.counted_quantity),
    counted_by_name: text(row.counted_by_name),
  };
}

export function normalizeComparisonLine(row) {
  const source = row && typeof row === 'object' ? row : {};

  return {
    id: positiveInt(source.id),
    runfood_articulo_id: positiveInt(source.runfood_articulo_id),
    inventory_item_id: positiveInt(source.inventory_item_id),
    nombre: text(source.nombre),
    unidad: text(source.unidad),
    descripcion: text(source.descripcion),
    contado: quantity(source.contado),
    contado_runfood: quantity(source.contado_runfood),
    runfood: quantity(source.runfood),
    diferencia: quantity(source.diferencia),
    sentido: SENTIDOS.has(source.sentido) ? source.sentido : null,
    areas: objects(source.areas).map(normalizeArea),
    decision: DECISIONS.has(source.decision) ? source.decision : null,
    decided_by_name: text(source.decided_by_name),
    nota: text(source.nota),
  };
}

function normalizeNotCounted(row) {
  return {
    runfood_articulo_id: positiveInt(row.runfood_articulo_id),
    codigo: text(row.codigo),
    descripcion: text(row.descripcion),
    inventory_item_id: positiveInt(row.inventory_item_id),
    nombre: text(row.nombre),
    unidad: text(row.unidad),
    existencia: quantity(row.existencia),
  };
}

function normalizeUnmapped(row) {
  return {
    runfood_articulo_id: positiveInt(row.runfood_articulo_id),
    codigo: text(row.codigo),
    descripcion: text(row.descripcion),
    existencia: quantity(row.existencia),
  };
}

function normalizeReviewGroup(row) {
  return {
    inventory_item_id: positiveInt(row.inventory_item_id),
    nombre: text(row.nombre),
    unidad: text(row.unidad),
    articulos: objects(row.articulos).map((article) => ({
      runfood_articulo_id: positiveInt(article.runfood_articulo_id),
      codigo: text(article.codigo),
      descripcion: text(article.descripcion),
    })),
  };
}

/** Normalizador puro de la comparación contra RunFood. */
export function normalizeComparison(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};

  return {
    id: positiveInt(source.id),
    fecha: text(source.fecha),
    estado: ESTADOS.has(source.estado) ? source.estado : null,
    momento: text(source.momento),
    foto_captured_at: text(source.foto_captured_at),
    discrepancias: nonNegativeInt(source.discrepancias),
    lineas: objects(source.lineas).map(normalizeComparisonLine),
    no_contados: objects(source.no_contados).map(normalizeNotCounted),
    sin_mapeo: objects(source.sin_mapeo).map(normalizeUnmapped),
    revisar_a_mano: objects(source.revisar_a_mano).map(normalizeReviewGroup),
    hay_mesas_abiertas: source.hay_mesas_abiertas === true,
  };
}

function handleComparisonResponse(res) {
  if (res.status === 403) {
    return { ...res, ok: false, error: RUNFOOD_COMPARISON_FORBIDDEN_MESSAGE };
  }
  if (!res.ok) {
    return res;
  }
  return { ...res, data: normalizeComparison(res.data?.data ?? res.data) };
}

export async function getRunfoodComparison(date) {
  assertValidDate(date);
  const res = await request(`${RUNFOOD_COMPARISON_PATH}?date=${encodeURIComponent(date)}`);
  return handleComparisonResponse(res);
}

export async function decideComparisonLine(lineId, decision, nota = null) {
  assertPositiveId(lineId, 'la línea');
  if (typeof decision !== 'string' || !DECISIONS.has(decision)) {
    throw new Error('La decisión debe ser "aceptada" o "reconteo".');
  }

  let cleanNota = null;
  if (nota !== null && nota !== undefined) {
    if (typeof nota !== 'string') {
      throw new Error('La nota debe ser texto.');
    }
    const trimmed = nota.trim();
    if (trimmed.length > 255) {
      throw new Error('La nota no puede tener más de 255 caracteres.');
    }
    cleanNota = trimmed === '' ? null : trimmed;
  }

  const body = cleanNota === null ? { decision } : { decision, nota: cleanNota };
  const res = await request(`${RUNFOOD_COMPARISON_PATH}/lines/${lineId}/decision`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return handleComparisonResponse(res);
}

export async function acceptAllComparison(comparisonId) {
  assertPositiveId(comparisonId, 'la comparación');
  const res = await request(`${RUNFOOD_COMPARISON_PATH}/${comparisonId}/accept-all`, {
    method: 'POST',
  });
  return handleComparisonResponse(res);
}
