import { request, requestBlob } from './apiClient';

/**
 * Cliente de la hoja de ajustes de RunFood (Brief 48p, vuelta 2).
 * Contrato: Briefs 60 y 60_fix del motor.
 *
 * Ualdo no escribe en RunFood: solo arma la hoja, la guarda y comprueba que
 * los ajustes hayan quedado. Los normalizadores son puros y nunca inventan
 * cantidades ni nombres.
 */

export const RUNFOOD_ADJUSTMENTS_PATH = '/inventory/runfood-adjustments';
export const RUNFOOD_ADJUSTMENTS_FORBIDDEN_MESSAGE = 'No tienes permiso para ver los ajustes de RunFood.';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const SENTIDOS = new Set(['subir', 'bajar']);
const RESULTADOS = new Set(['igual', 'sin_cambio', 'distinto']);
const ESTADOS = new Set([
  'sin_foto',
  'provisional',
  'sin_foto_del_cierre',
  'desactualizada',
  'lista',
  'abierta',
  'pasada',
  'verificada',
]);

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
const strings = (value) => (Array.isArray(value) ? value.filter((row) => typeof row === 'string' && row.trim() !== '') : []);

/** Una línea de la hoja: artículo de RunFood, insumo de Ualdo y ajuste. */
export function normalizeAdjustmentLine(row) {
  const source = row && typeof row === 'object' ? row : {};

  return {
    runfood_articulo_id: positiveInt(source.runfood_articulo_id),
    codigo: text(source.codigo),
    descripcion: text(source.descripcion),
    inventory_item_id: positiveInt(source.inventory_item_id),
    nombre: text(source.nombre),
    unidad: text(source.unidad),
    factor: quantity(source.factor),
    ualdo: quantity(source.ualdo),
    runfood: quantity(source.runfood),
    debe_quedar: quantity(source.debe_quedar),
    ajuste: quantity(source.ajuste),
    sentido: SENTIDOS.has(source.sentido) ? source.sentido : null,
    aplicado: typeof source.aplicado === 'boolean' ? source.aplicado : null,
    runfood_despues: quantity(source.runfood_despues),
    resultado: RESULTADOS.has(source.resultado) ? source.resultado : null,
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

function normalizeUnmappedRow(row) {
  return {
    runfood_articulo_id: positiveInt(row.runfood_articulo_id),
    codigo: text(row.codigo),
    descripcion: text(row.descripcion),
    existencia: quantity(row.existencia),
  };
}

function normalizeVerification(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};

  return {
    verificada: source.verificada === true,
    snapshot_id: positiveInt(source.snapshot_id),
    sin_cambio: nonNegativeInt(source.sin_cambio),
    distinto: nonNegativeInt(source.distinto),
    faltan: nonNegativeInt(source.faltan),
  };
}

/** Hoja de ajustes de una fecha, con su estado y sus líneas. */
export function normalizeAdjustmentSheet(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};

  return {
    id: positiveInt(source.id),
    guardada: source.guardada === true,
    fecha: text(source.fecha),
    estado: ESTADOS.has(source.estado) ? source.estado : null,
    motivo: text(source.motivo),
    momento_cierre: text(source.momento_cierre),
    foto_captured_at: text(source.foto_captured_at),
    foto_last_seen_at: text(source.foto_last_seen_at),
    marcada_el: text(source.marcada_el),
    lineas: objects(source.lineas).map(normalizeAdjustmentLine),
    revisar_a_mano: objects(source.revisar_a_mano).map(normalizeReviewGroup),
    sin_mapeo: objects(source.sin_mapeo).map(normalizeUnmappedRow),
    negativos_en_runfood: nonNegativeInt(source.negativos_en_runfood),
    areas_pendientes: strings(source.areas_pendientes),
    snapshot_id: positiveInt(source.snapshot_id),
    verificacion: normalizeVerification(source.verificacion),
  };
}

function forbidden(res) {
  return { ...res, ok: false, error: RUNFOOD_ADJUSTMENTS_FORBIDDEN_MESSAGE };
}

function invalidDate() {
  return { ok: false, status: 400, error: 'La fecha debe tener formato AAAA-MM-DD.' };
}

function invalidId() {
  return { ok: false, status: 400, error: 'Indica la hoja de ajustes que ya pasaste a RunFood.' };
}

/** GET /inventory/runfood-adjustments?date= */
export async function getAdjustmentSheet(date) {
  if (!DATE_REGEX.test(String(date || ''))) return invalidDate();

  const params = new URLSearchParams({ date: String(date) });
  const res = await request(`${RUNFOOD_ADJUSTMENTS_PATH}?${params.toString()}`);
  if (res.status === 403) return forbidden(res);
  if (!res.ok) return res;

  return { ...res, data: normalizeAdjustmentSheet(res.data?.data), meta: res.data?.meta || {} };
}

/** POST /inventory/runfood-adjustments { date } */
export async function saveAdjustmentSheet(date) {
  if (!DATE_REGEX.test(String(date || ''))) return invalidDate();

  const res = await request(RUNFOOD_ADJUSTMENTS_PATH, { method: 'POST', body: { date: String(date) } });
  if (res.status === 403) return forbidden(res);
  if (!res.ok) return res;

  return { ...res, data: normalizeAdjustmentSheet(res.data?.data), meta: res.data?.meta || {} };
}

/** POST /inventory/runfood-adjustments/{id}/mark-applied */
export async function markApplied(id) {
  const sheetId = positiveInt(id);
  if (sheetId === null) return invalidId();

  const res = await request(`${RUNFOOD_ADJUSTMENTS_PATH}/${sheetId}/mark-applied`, { method: 'POST' });
  if (res.status === 403) return forbidden(res);
  if (!res.ok) return res;

  return { ...res, data: normalizeAdjustmentSheet(res.data?.data), meta: res.data?.meta || {} };
}

/** GET /inventory/runfood-adjustments/{id}.csv (Blob para descargar en el navegador). */
export async function downloadAdjustmentCsv(id) {
  const sheetId = positiveInt(id);
  if (sheetId === null) return invalidId();

  const res = await requestBlob(`${RUNFOOD_ADJUSTMENTS_PATH}/${sheetId}.csv`);
  if (res.status === 403) return { ...res, error: RUNFOOD_ADJUSTMENTS_FORBIDDEN_MESSAGE };

  return res;
}
