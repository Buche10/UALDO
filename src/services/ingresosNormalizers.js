/**
 * Validaciones y helpers puros de los ingresos (Brief 63p).
 * No inventan datos: solo validan, recortan y ordenan lo que llega.
 */

export const INGRESO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const INGRESO_STATUSES = Object.freeze(['pendiente', 'aceptado', 'rechazado', 'anulado']);
export const INGRESO_ORIGENS = Object.freeze(['compra', 'traslado', 'otro']);
export const INGRESO_MAX_QUANTITY = 1000000;
export const INGRESO_CHANGED_MESSAGE = 'Este ingreso cambió después de que lo viste. Revísalo de nuevo.';
export const INGRESO_FORBIDDEN_MESSAGE = 'No tienes permiso para hacer eso con los ingresos.';
export const INGRESO_NETWORK_MESSAGE = 'Sin conexión. No se pudo completar; vuelve a intentarlo.';

const CONFLICT_PATTERN = /cambió después|ya fue decidido/;

/**
 * Convierte un valor en entero positivo o devuelve null.
 * @param {unknown} value
 * @returns {number|null}
 */
export function toPositiveInt(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) ? parseInt(trimmed, 10) : null;
}

/**
 * Valida una fecha en formato AAAA-MM-DD que exista en el calendario.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIngresoDate(value) {
  if (typeof value !== 'string' || !INGRESO_DATE_REGEX.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00`);
  return !Number.isNaN(parsed.getTime());
}

/**
 * Normaliza una cantidad de ingreso: texto decimal positivo, hasta 3 decimales,
 * acepta coma decimal y no pasa de 1 000 000. Devuelve el texto o null.
 * @param {unknown} raw
 * @returns {string|null}
 */
export function normalizeIngresoQuantity(raw) {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim().replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(str)) return null;
  const num = Number(str);
  if (num <= 0 || num > INGRESO_MAX_QUANTITY) return null;
  return str;
}

/**
 * Motivo del rechazo: de 3 a 255 caracteres. Devuelve el texto recortado o null.
 * @param {unknown} raw
 * @returns {string|null}
 */
export function normalizeRejectReason(raw) {
  const text = String(raw ?? '').trim();
  return text.length >= 3 && text.length <= 255 ? text : null;
}

/**
 * Nota opcional: hasta 255 caracteres. Vacío es válido y devuelve ''.
 * @param {unknown} raw
 * @returns {string|null}
 */
export function normalizeNote(raw) {
  const text = String(raw ?? '').trim();
  return text.length <= 255 ? text : null;
}

/**
 * Arma los filtros de la lista de ingresos o devuelve null si alguno no es válido.
 * @param {{ status?: string, fecha?: string, mine?: boolean, page?: number }} filters
 * @returns {object|null}
 */
export function buildIngresoListParams({ status = '', fecha = '', mine = false, page = 1 } = {}) {
  if (status && !INGRESO_STATUSES.includes(status)) return null;
  if (fecha && !isValidIngresoDate(fecha)) return null;
  const pageNumber = toPositiveInt(page) ?? 1;
  const params = { page: pageNumber };
  if (status) params.status = status;
  if (fecha) params.fecha = fecha;
  if (mine) params.mine = 1;
  return params;
}

/**
 * Devuelve el primer mensaje de error por campo del motor.
 * @param {object} errors
 * @returns {string|null}
 */
export function firstFieldError(errors) {
  if (!errors || typeof errors !== 'object') return null;
  for (const value of Object.values(errors)) {
    const message = Array.isArray(value) ? value[0] : value;
    if (typeof message === 'string' && message) return message;
  }
  return null;
}

/**
 * True si la respuesta dice que otro ya cambió o decidió el ingreso.
 * @param {{ status?: number, data?: { message?: string } }} res
 * @returns {boolean}
 */
export function isIngresoConflict(res) {
  if (res?.status === 409) return true;
  return res?.status === 422 && CONFLICT_PATTERN.test(String(res?.data?.message || ''));
}

/**
 * Ordena los pendientes de más antiguo a más reciente, sin mutar la lista.
 * @param {Array<object>} list
 * @returns {Array<object>}
 */
export function sortOldestFirst(list) {
  return [...list].sort((a, b) => ingresoSortKey(a).localeCompare(ingresoSortKey(b)));
}

function ingresoSortKey(ingreso) {
  return `${ingreso?.anotado_el || ''}T${ingreso?.anotado_a || ''}`;
}
