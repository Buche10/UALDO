import { request } from './apiClient';
import { isValidLocation } from './inventoryLocations';
import {
  INGRESO_CHANGED_MESSAGE,
  INGRESO_FORBIDDEN_MESSAGE,
  INGRESO_NETWORK_MESSAGE,
  INGRESO_ORIGENS,
  buildIngresoListParams,
  firstFieldError,
  isIngresoConflict,
  normalizeIngresoQuantity,
  normalizeNote,
  normalizeRejectReason,
  toPositiveInt,
} from './ingresosNormalizers';

/**
 * Cliente de ingresos de inventario (Brief 63p).
 * Base: /api/v1/inventory/ingresos. Valida antes de llamar y traduce
 * 403, 409, 422 y los errores de red a un mismo shape.
 */

const BASE = '/inventory/ingresos';
const MAX_DECIDE_ITEMS = 50;

const fail = (status, error, fieldErrors = {}) => ({
  ok: false,
  status,
  error,
  fieldErrors,
  data: null,
  isNetworkError: false,
  conflict: false,
});

/**
 * Traduce una respuesta fallida del motor a un error de ingresos.
 * @param {object} res
 * @returns {object}
 */
export function mapIngresoError(res) {
  if (res?.isNetworkError) {
    return { ...fail(res.status || 0, INGRESO_NETWORK_MESSAGE), isNetworkError: true };
  }
  const fieldErrors = res?.data?.errors && typeof res.data.errors === 'object' ? res.data.errors : {};
  // En un 422 el primer error por campo dice más que el mensaje genérico de Laravel.
  const firstError = firstFieldError(fieldErrors);
  const engineMessage = res?.status === 422
    ? (firstError || res?.data?.message || res?.error)
    : (res?.data?.message || firstError || res?.error);
  let error = engineMessage;
  if (res?.status === 403) error = res?.data?.message || INGRESO_FORBIDDEN_MESSAGE;
  if (res?.status === 409) error = engineMessage || INGRESO_CHANGED_MESSAGE;
  return {
    ...fail(res?.status || 0, error || 'Error al guardar el ingreso.', fieldErrors),
    data: res?.data || null,
    conflict: isIngresoConflict(res),
  };
}

const settle = (res) => (res.ok ? res : mapIngresoError(res));

function withQuery(path, params) {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
  return `${path}?${query.toString()}`;
}

/**
 * Lista ingresos. Sin `approve` el motor devuelve solo los propios.
 * @param {{ status?: string, fecha?: string, mine?: boolean, page?: number }} filters
 */
export const listIngresos = async (filters = {}) => {
  const params = buildIngresoListParams(filters);
  if (!params) return fail(400, 'Filtro de ingresos no válido.');
  return settle(await request(withQuery(BASE, params)));
};

/**
 * Trae todas las páginas de ingresos (hasta `maxPages`) y las devuelve juntas.
 * @param {object} filters
 * @param {number} [maxPages]
 */
export const listAllIngresos = async (filters = {}, maxPages = 5) => {
  const ingresos = [];
  let meta = null;
  for (let page = 1; page <= maxPages; page += 1) {
    const res = await listIngresos({ ...filters, page });
    if (!res.ok) return res;
    ingresos.push(...(Array.isArray(res.data?.data) ? res.data.data : []));
    meta = res.data?.meta || meta;
    if (page >= Number(meta?.last_page || 1)) break;
  }
  return { ok: true, status: 200, data: { data: ingresos, meta }, ingresos };
};

/**
 * Detalle de un ingreso con sus eventos.
 * @param {number|string} id
 */
export const getIngreso = async (id) => {
  const parsed = toPositiveInt(id);
  if (!parsed) return fail(400, 'Identificador de ingreso inválido.');
  return settle(await request(`${BASE}/${parsed}`));
};

function newClientUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Arma el cuerpo de un ingreso validado campo por campo.
 * En corrección todos los campos son opcionales.
 */
function buildIngresoBody(data = {}, { partial = false } = {}) {
  const errors = {};
  const body = {};

  if (!partial || data.inventory_item_id !== undefined) {
    const itemId = toPositiveInt(data.inventory_item_id);
    if (!itemId) errors.inventory_item_id = ['Elige un insumo.'];
    else body.inventory_item_id = itemId;
  }

  if (data.quantity !== undefined) {
    const quantity = normalizeIngresoQuantity(data.quantity);
    if (!quantity) errors.quantity = ['La cantidad debe ser un número mayor que 0, con hasta 3 decimales.'];
    else body.quantity = quantity;
  }

  if (data.location !== undefined) {
    const location = String(data.location || '').trim().toLowerCase();
    if (!isValidLocation(location)) errors.location = ['El área debe ser bodega, cocina o salón.'];
    else body.location = location;
  }

  if (data.origen !== undefined && data.origen !== null && data.origen !== '') {
    if (!INGRESO_ORIGENS.includes(data.origen)) errors.origen = ['El origen debe ser compra, traslado u otro.'];
    else body.origen = data.origen;
  }

  for (const key of ['supplier_id', 'purchase_id']) {
    if (data[key] === undefined || data[key] === null || data[key] === '') continue;
    const parsed = toPositiveInt(data[key]);
    if (!parsed) errors[key] = ['Identificador no válido.'];
    else body[key] = parsed;
  }

  if (data.note !== undefined && data.note !== null) {
    const note = normalizeNote(data.note);
    if (note === null) errors.note = ['La nota no puede pasar de 255 caracteres.'];
    else body.note = note;
  }

  return { body, errors };
}

/**
 * Registra un ingreso. Reutiliza `client_uuid` si llega (reintento del mismo formulario).
 * @param {object} data
 */
export const createIngreso = async (data = {}) => {
  const { body, errors } = buildIngresoBody(data);
  if (Object.keys(errors).length > 0) return fail(422, firstFieldError(errors), errors);
  const clientUuid = data.client_uuid || newClientUuid();
  return settle(await request(BASE, { method: 'POST', body: { ...body, client_uuid: clientUuid } }));
};

/**
 * Corrige un ingreso propio pendiente o rechazado, enviando la `version` vista.
 * @param {number|string} id
 * @param {object} data
 * @param {number|string} version
 */
export const correctIngreso = async (id, data = {}, version) => {
  const parsedId = toPositiveInt(id);
  const parsedVersion = toPositiveInt(version);
  if (!parsedId) return fail(400, 'Identificador de ingreso inválido.');
  if (!parsedVersion) return fail(400, 'Versión de ingreso inválida.');
  const { body, errors } = buildIngresoBody(data, { partial: true });
  if (Object.keys(errors).length > 0) return fail(422, firstFieldError(errors), errors);
  return settle(await request(`${BASE}/${parsedId}`, { method: 'PUT', body: { ...body, version: parsedVersion } }));
};

/**
 * Anula un ingreso propio pendiente o rechazado.
 * @param {number|string} id
 */
export const annulIngreso = async (id) => {
  const parsed = toPositiveInt(id);
  if (!parsed) return fail(400, 'Identificador de ingreso inválido.');
  return settle(await request(`${BASE}/${parsed}/annul`, { method: 'POST' }));
};

/**
 * Acepta un ingreso pendiente con la `version` vista.
 * @param {number|string} id
 * @param {number|string} version
 */
export const acceptIngreso = async (id, version) => {
  const parsed = toPositiveInt(id);
  const parsedVersion = toPositiveInt(version);
  if (!parsed) return fail(400, 'Identificador de ingreso inválido.');
  if (!parsedVersion) return fail(400, 'Versión de ingreso inválida.');
  return settle(await request(`${BASE}/${parsed}/accept`, { method: 'POST', body: { version: parsedVersion } }));
};

/**
 * Rechaza un ingreso pendiente con un motivo obligatorio.
 * @param {number|string} id
 * @param {string} reason
 * @param {number|string} version
 */
export const rejectIngreso = async (id, reason, version) => {
  const parsed = toPositiveInt(id);
  const parsedVersion = toPositiveInt(version);
  if (!parsed) return fail(400, 'Identificador de ingreso inválido.');
  if (!parsedVersion) return fail(400, 'Versión de ingreso inválida.');
  const cleanReason = normalizeRejectReason(reason);
  if (!cleanReason) {
    const message = 'Escribe el motivo del rechazo (de 3 a 255 caracteres).';
    return fail(422, message, { reason: [message] });
  }
  return settle(await request(`${BASE}/${parsed}/reject`, { method: 'POST', body: { reason: cleanReason, version: parsedVersion } }));
};

/**
 * Decide varios ingresos a la vez. El motor responde un resultado por ingreso.
 * @param {{ accept?: Array<{id: number|string, version: number|string}>, reject?: Array<{id: number|string, reason: string, version: number|string}> }} decision
 */
export const decideIngresos = async ({ accept = [], reject = [] } = {}) => {
  const toRef = (item, withReason = false) => {
    const ref = { id: toPositiveInt(item?.id), version: toPositiveInt(item?.version) };
    if (withReason) ref.reason = normalizeRejectReason(item?.reason);
    return ref;
  };
  const acceptRefs = (accept || []).map((item) => toRef(item));
  const rejectRefs = (reject || []).map((item) => toRef(item, true));
  const all = [...acceptRefs, ...rejectRefs];
  if (all.length === 0 || all.length > MAX_DECIDE_ITEMS) return fail(400, 'Selecciona entre 1 y 50 ingresos.');
  if (all.some((ref) => !ref.id || !ref.version)) return fail(400, 'Cada ingreso necesita su id y su versión.');
  if (rejectRefs.some((ref) => !ref.reason)) return fail(422, 'Escribe el motivo del rechazo (de 3 a 255 caracteres).');
  const body = {};
  if (acceptRefs.length > 0) body.accept = acceptRefs;
  if (rejectRefs.length > 0) body.reject = rejectRefs;
  return settle(await request(`${BASE}/decide`, { method: 'POST', body }));
};

/**
 * Ajustes de cocina del negocio. Solo `settings.manage` puede leerlos; quien no
 * puede recibe un 403 y la app sigue sin filtrar.
 */
export const getKitchenSettings = async () => request('/restaurant/inventory/kitchen-settings');
