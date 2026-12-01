import { request } from './apiClient';
import { todayDateString } from './dateStrings';

/**
 * Cliente de la pestaña Carnes de cocina (Brief 67p).
 * Contrato: Briefs 67 y 68 del motor (UaldoBusiness/docs/API-kitchen-meat.md).
 *
 * Las cantidades llegan como cadenas decimales. Se conservan tal cual en
 * `texto` y se convierten a número en `valor` solo para mostrar y comparar.
 * Los normalizadores son puros y nunca inventan cantidades ni nombres.
 */

export const KITCHEN_MEAT_PATH = '/restaurant/kitchen-meat';
export const KITCHEN_MEAT_FORBIDDEN_MESSAGE = 'No tienes permiso para ver las carnes de cocina.';
export const WITHDRAWAL_MAX_LINES = 30;
export const WITHDRAWAL_MAX_QUANTITY = 500;
export const WITHDRAWAL_NOTE_MAX_LENGTH = 200;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const text = (value) => (typeof value === 'string' && value.trim() !== '' ? value : null);
const positiveInt = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
};
const objects = (value) => (Array.isArray(value) ? value.filter((row) => row && typeof row === 'object') : []);

/** Cantidad del motor: texto original y valor numérico para mostrar. */
export function normalizeQuantity(value) {
  if (value === null || value === undefined || value === '') {
    return { texto: null, valor: null };
  }
  const texto = String(value);
  return { texto, valor: Number(texto) };
}

const QUANTITY_FIELDS = [
  'habia_ayer',
  'sacado_de_bodega_ayer',
  'comandas_ayer',
  'otros_ayer',
  'quedo_ayer',
  'sacado_hoy',
  'ahora',
  'en_bodega',
];

/** Un corte de la tabla del día. */
export function normalizeCut(row) {
  const source = row && typeof row === 'object' ? row : {};
  const quantities = Object.fromEntries(QUANTITY_FIELDS.map((field) => [field, normalizeQuantity(source[field])]));

  return {
    inventory_item_id: positiveInt(source.inventory_item_id),
    nombre: text(source.nombre),
    unidad: text(source.unidad),
    ...quantities,
  };
}

function normalizeSinReceta(row) {
  const source = row && typeof row === 'object' ? row : {};
  return {
    descripcion: text(source.descripcion) ?? text(source.nombre),
    codigo: text(source.codigo),
    cantidad: normalizeQuantity(source.cantidad),
  };
}

/** Tabla del día (GET /restaurant/kitchen-meat?date=). */
export function normalizeKitchenMeatBoard(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};

  return {
    fecha: text(source.fecha),
    ayer: text(source.ayer),
    comandas_listas: source.comandas_listas === true,
    sin_receta: objects(source.sin_receta).map(normalizeSinReceta),
    cortes: objects(source.cortes).map(normalizeCut),
  };
}

/** Una fila del historial de movimientos de cocina. */
export function normalizeMovement(row, page, index) {
  const source = row && typeof row === 'object' ? row : {};

  return {
    id: positiveInt(source.id) ?? `page-${page}-${index}`,
    fecha: text(source.fecha),
    hora: text(source.hora),
    usuario: text(source.usuario),
    corte: text(source.corte),
    tipo: text(source.tipo),
    cantidad: normalizeQuantity(source.cantidad),
    lote: text(source.lote),
    motivo: text(source.motivo),
  };
}

/** Página del historial, con la forma que espera usePagedList. Acepta la lista sola o { data, meta }. */
export function normalizeMovementsPage(raw, page) {
  const source = Array.isArray(raw) ? { data: raw } : (raw && typeof raw === 'object' ? raw : {});
  const meta = source.meta && typeof source.meta === 'object' ? source.meta : {};

  return {
    data: objects(source.data).map((row, index) => normalizeMovement(row, page, index)),
    meta: {
      current_page: positiveInt(meta.current_page) ?? page,
      last_page: positiveInt(meta.last_page) ?? 1,
    },
  };
}

/**
 * Mensajes de validación del motor, sin cambios.
 * Acepta { errors: { campo: [mensajes] } } o { errors: [{ campo, mensajes }] }.
 */
export function normalizeValidationErrors(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const errors = source.errors;

  if (Array.isArray(errors)) {
    return errors
      .filter((row) => row && typeof row === 'object')
      .map((row) => ({
        campo: typeof row.campo === 'string' ? row.campo : typeof row.field === 'string' ? row.field : '',
        mensajes: Array.isArray(row.mensajes) ? row.mensajes.filter((m) => typeof m === 'string') : [],
      }));
  }

  if (errors && typeof errors === 'object') {
    return Object.entries(errors).map(([campo, mensajes]) => ({
      campo,
      mensajes: Array.isArray(mensajes) ? mensajes.filter((m) => typeof m === 'string') : [],
    }));
  }

  return [];
}

function handleResponse(res) {
  if (res.status === 403) {
    return { ...res, ok: false, error: KITCHEN_MEAT_FORBIDDEN_MESSAGE };
  }
  return res;
}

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

/** GET /restaurant/kitchen-meat?date= (sin fecha, el motor usa hoy). */
export async function fetchKitchenMeatBoard(date = null) {
  const targetDate = date ?? todayDateString();
  assertValidDate(targetDate);

  const res = await request(`${KITCHEN_MEAT_PATH}?date=${encodeURIComponent(targetDate)}`);
  const handled = handleResponse(res);
  if (!handled.ok) {
    return { ...handled, data: { fecha: targetDate } };
  }

  return { ...handled, data: normalizeKitchenMeatBoard(res.data?.data ?? res.data) };
}

/**
 * POST /restaurant/kitchen-meat/withdrawals
 *
 * @param {Object} payload
 * @param {string} payload.clientUuid  Idempotencia: el mismo uuid no duplica el retiro.
 * @param {string} [payload.note]
 * @param {Array<{inventory_item_id: number, quantity: number}>} payload.lines
 */
export async function createKitchenMeatWithdrawal({ clientUuid, note = '', lines } = {}) {
  if (typeof clientUuid !== 'string' || clientUuid.trim() === '') {
    throw new Error('Falta el identificador del retiro.');
  }
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > WITHDRAWAL_MAX_LINES) {
    throw new Error(`Indica entre 1 y ${WITHDRAWAL_MAX_LINES} cortes.`);
  }

  lines.forEach((line) => {
    assertPositiveId(line?.inventory_item_id, 'el corte');
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > WITHDRAWAL_MAX_QUANTITY) {
      throw new Error(`La cantidad debe ser un número entero de 1 a ${WITHDRAWAL_MAX_QUANTITY}.`);
    }
  });

  const trimmedNote = typeof note === 'string' ? note.trim() : '';
  if (trimmedNote.length > WITHDRAWAL_NOTE_MAX_LENGTH) {
    throw new Error(`La nota no puede tener más de ${WITHDRAWAL_NOTE_MAX_LENGTH} caracteres.`);
  }

  const body = {
    client_uuid: clientUuid,
    lines: lines.map((line) => ({ inventory_item_id: line.inventory_item_id, quantity: line.quantity })),
  };
  if (trimmedNote !== '') {
    body.note = trimmedNote;
  }

  return handleResponse(await request(`${KITCHEN_MEAT_PATH}/withdrawals`, { method: 'POST', body }));
}

/** GET /restaurant/kitchen-meat/movements?date=&item_id=&page= */
export async function fetchKitchenMeatMovements({ date, itemId = null, page = 1 } = {}) {
  assertValidDate(date);
  if (itemId !== null) {
    assertPositiveId(Number(itemId), 'el corte');
  }
  const safePage = positiveInt(page) ?? 1;

  const params = new URLSearchParams({ date });
  if (itemId !== null) {
    params.set('item_id', String(itemId));
  }
  if (safePage > 1) {
    params.set('page', String(safePage));
  }

  const res = handleResponse(await request(`${KITCHEN_MEAT_PATH}/movements?${params.toString()}`));
  if (!res.ok) {
    return res;
  }

  // El motor puede devolver la página suelta ({ data, meta }) o envuelta en { success, data }.
  const outer = res.data;
  const source = outer?.meta && typeof outer.meta === 'object' ? outer : (outer?.data ?? outer);
  return { ...res, data: normalizeMovementsPage(source, safePage) };
}
