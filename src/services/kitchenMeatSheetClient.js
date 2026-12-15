import { request } from './apiClient';
import { todayDateString } from './dateStrings';
import { KITCHEN_MEAT_PATH, KITCHEN_MEAT_FORBIDDEN_MESSAGE, normalizeQuantity } from './kitchenMeatClient';

/**
 * Cliente de la planilla de carnes del día (Brief 71p).
 * Contrato: Brief 76 del motor, secciones 7 a 11 de `docs/API-kitchen-meat.md`.
 *
 * Regla "a ciegas": `normalizeKitchenMeatSheet` copia solo los campos del contrato
 * de la planilla. Si el motor llegara a enviar `ahora`, `en_bodega`, `comandas`,
 * `esperado` o `diferencia`, esas claves no pasan al estado de la app.
 *
 * Las cantidades del motor llegan como texto. Las que escribe el usuario aceptan
 * coma decimal y se envían con punto.
 */

export const SHEET_PATH = `${KITCHEN_MEAT_PATH}/sheet`;
export const SHEET_ARRIVALS_PATH = `${KITCHEN_MEAT_PATH}/arrivals`;
export const SHEET_LOCATIONS = ['kitchen', 'warehouse'];
export const SHEET_COUNT_MAX_LINES = 30;
export const SHEET_MAX_QUANTITY = 5000;
export const SHEET_ARRIVAL_MAX_PORTIONS = 2000;
export const SHEET_ARRIVAL_MAX_KG = 500;
export const SHEET_NOTE_MAX_LENGTH = 200;
export const SHEET_REASON_MIN = 3;
export const SHEET_REASON_MAX = 200;
export const SHEET_FORBIDDEN_MESSAGE = KITCHEN_MEAT_FORBIDDEN_MESSAGE;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL_REGEX = /^\d{1,7}(\.\d{1,3})?$/;
const ESTADOS = ['abierta', 'terminada', 'enviada', 'validada'];
const MISSING_REGEX = /^Falta anotar:\s*(.+?)\.\s*$/;
const MISSING_TAIL_REGEX = /\s+y\s+\d+\s+más$/;

const text = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);
const positiveInt = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
};
const wholeInt = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
};
const objects = (value) => (Array.isArray(value) ? value.filter((row) => row && typeof row === 'object') : []);
const payload = (res) => (res?.data?.data ?? res?.data);

function handleResponse(res) {
  if (res.status === 403) {
    return { ...res, ok: false, error: SHEET_FORBIDDEN_MESSAGE };
  }
  return res;
}

function assertValidDate(date) {
  if (typeof date !== 'string' || !DATE_REGEX.test(date)) {
    throw new Error('La fecha debe tener el formato AAAA-MM-DD.');
  }
}

function assertLocation(location) {
  if (!SHEET_LOCATIONS.includes(location)) {
    throw new Error('La ubicación debe ser cocina o bodega.');
  }
}

/**
 * Cantidad escrita por el usuario a texto del motor: coma por punto, sin ceros de más.
 * Devuelve null con el campo vacío; lanza si el formato no es un decimal de 3 cifras.
 */
export function toEngineQuantity(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim().replace(',', '.');
  if (trimmed === '') return null;
  if (!DECIMAL_REGEX.test(trimmed)) {
    throw new Error('Debe ser un número de hasta 3 decimales.');
  }
  return trimmed.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}

function assertRange(value, min, max, message) {
  if (value === null) return null;
  const number = Number(value);
  if (number < min || number > max) throw new Error(message);
  return value;
}

function requireRange(value, min, max, emptyMessage, message) {
  const quantity = toEngineQuantity(value);
  if (quantity === null) throw new Error(emptyMessage);
  return assertRange(quantity, min, max, message);
}

/** Ubicación de la planilla: estado del cierre y quién lo terminó. */
function normalizePlace(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    estado: ESTADOS.includes(source.estado) ? source.estado : 'abierta',
    terminada_por: text(source.terminada_por),
    terminada_a_las: text(source.terminada_a_las),
  };
}

/** Par cocina/bodega de cantidades contadas. */
function normalizePair(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return { cocina: normalizeQuantity(source.cocina), bodega: normalizeQuantity(source.bodega) };
}

/** Una llegada de carne, con la marca de anulación. */
export function normalizeSheetArrival(row) {
  const source = row && typeof row === 'object' ? row : {};
  return {
    id: positiveInt(source.id),
    inventory_item_id: positiveInt(source.inventory_item_id),
    corte: text(source.corte),
    portions: normalizeQuantity(source.portions),
    weight_kg: normalizeQuantity(source.weight_kg),
    waste_kg: normalizeQuantity(source.waste_kg),
    gramos_por_porcion: positiveInt(source.gramos_por_porcion),
    note: text(source.note),
    registrado_por: text(source.registrado_por),
    hora: text(source.hora),
    anulada: source.anulada === true,
  };
}

/** Un corte de la planilla: solo lo que anotó la cocina, nunca una cifra de Ualdo. */
export function normalizeSheetCut(row) {
  const source = row && typeof row === 'object' ? row : {};
  return {
    inventory_item_id: positiveInt(source.inventory_item_id),
    grupo: text(source.grupo),
    orden: wholeInt(source.orden),
    nombre: text(source.nombre),
    unidad: text(source.unidad),
    ayer: normalizePair(source.ayer),
    llegadas: objects(source.llegadas).map(normalizeSheetArrival),
    paso_a_cocina: normalizeQuantity(source.paso_a_cocina),
    existencia: normalizePair(source.existencia),
  };
}

/** Planilla del día (GET /restaurant/kitchen-meat/sheet?date=). */
export function normalizeKitchenMeatSheet(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    fecha: text(source.fecha),
    cocina: normalizePlace(source.cocina),
    bodega: normalizePlace(source.bodega),
    cortes: objects(source.cortes).map(normalizeSheetCut),
  };
}

/** Cortes que nombra el 422 del motor: "Falta anotar: Lomo, Vacío." o "... y 3 más". */
export function parseMissingCuts(mensaje) {
  const match = typeof mensaje === 'string' ? mensaje.match(MISSING_REGEX) : null;
  if (!match) return [];
  return match[1]
    .replace(MISSING_TAIL_REGEX, '')
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');
}

/** GET /restaurant/kitchen-meat/sheet?date= (sin fecha, el motor usa hoy). */
export async function fetchKitchenMeatSheet(date = null) {
  const targetDate = date ?? todayDateString();
  assertValidDate(targetDate);

  const res = handleResponse(await request(`${SHEET_PATH}?date=${encodeURIComponent(targetDate)}`));
  if (!res.ok) return { ...res, data: { fecha: targetDate, cortes: [] } };

  return { ...res, data: normalizeKitchenMeatSheet(payload(res)) };
}

/** Una línea del conteo: corte de la planilla y cantidad contada. */
function sheetCountLine(line) {
  const itemId = positiveInt(line?.inventory_item_id);
  if (itemId === null) throw new Error('Cada línea necesita un corte válido.');

  return {
    inventory_item_id: itemId,
    counted_quantity: requireRange(
      line?.counted_quantity,
      0,
      SHEET_MAX_QUANTITY,
      'Indica la cantidad contada de cada corte.',
      `La cantidad debe estar entre 0 y ${SHEET_MAX_QUANTITY}.`,
    ),
  };
}

/**
 * PUT /restaurant/kitchen-meat/sheet/count
 * Responde 200 con la planilla completa, otra vez a ciegas.
 *
 * @param {Object} input
 * @param {string} input.date  AAAA-MM-DD.
 * @param {'kitchen'|'warehouse'} input.location
 * @param {Array<{inventory_item_id: number, counted_quantity: string}>} input.lines
 */
export async function saveKitchenMeatCount({ date, location, lines } = {}) {
  assertValidDate(date);
  assertLocation(location);
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > SHEET_COUNT_MAX_LINES) {
    throw new Error(`Anota entre 1 y ${SHEET_COUNT_MAX_LINES} cortes por tanda.`);
  }

  const body = { date, location, lines: lines.map(sheetCountLine) };

  const res = handleResponse(await request(`${SHEET_PATH}/count`, { method: 'PUT', body }));
  if (!res.ok) return res;

  return { ...res, data: normalizeKitchenMeatSheet(payload(res)) };
}

/**
 * POST /restaurant/kitchen-meat/sheet/finish
 *
 * En 200 y en 202 devuelve `{ estado, mensaje }`. En 422 devuelve el mensaje del
 * motor y los cortes que nombra, para resaltar las tarjetas que faltan.
 */
export async function finishKitchenMeatSheet({ date, location } = {}) {
  assertValidDate(date);
  assertLocation(location);

  const res = handleResponse(await request(`${SHEET_PATH}/finish`, { method: 'POST', body: { date, location } }));
  if (!res.ok) {
    const mensaje = res.error || 'No se pudo terminar la planilla.';
    return { ok: false, status: res.status, error: mensaje, mensaje, faltantes: parseMissingCuts(mensaje) };
  }

  const data = payload(res) ?? {};
  return {
    ok: true,
    status: res.status,
    error: null,
    estado: text(data.estado),
    mensaje: text(data.mensaje) ?? '',
    faltantes: [],
  };
}

/**
 * POST /restaurant/kitchen-meat/arrivals
 * El `client_uuid` es obligatorio: el mismo uuid no duplica la llegada.
 */
export async function createKitchenMeatArrival({
  clientUuid,
  inventoryItemId,
  portions,
  weightKg = null,
  wasteKg = null,
  note = null,
} = {}) {
  if (typeof clientUuid !== 'string' || clientUuid.trim() === '') {
    throw new Error('Falta el identificador de la llegada.');
  }
  const itemId = positiveInt(inventoryItemId);
  if (itemId === null) throw new Error('Elige el corte que llegó.');

  const body = {
    client_uuid: clientUuid.trim(),
    inventory_item_id: itemId,
    portions: requireRange(
      portions,
      0.001,
      SHEET_ARRIVAL_MAX_PORTIONS,
      'Indica cuántas porciones salieron.',
      `Las porciones deben ser mayores que cero y hasta ${SHEET_ARRIVAL_MAX_PORTIONS}.`,
    ),
  };

  const weight = assertRange(
    toEngineQuantity(weightKg),
    0.001,
    SHEET_ARRIVAL_MAX_KG,
    `El peso debe estar entre 0 y ${SHEET_ARRIVAL_MAX_KG} kg.`,
  );
  if (weight !== null) body.weight_kg = weight;

  const waste = assertRange(
    toEngineQuantity(wasteKg),
    0,
    SHEET_ARRIVAL_MAX_KG,
    `La merma debe estar entre 0 y ${SHEET_ARRIVAL_MAX_KG} kg.`,
  );
  if (waste !== null) body.waste_kg = waste;

  const trimmedNote = text(note);
  if (trimmedNote !== null) {
    if (trimmedNote.length > SHEET_NOTE_MAX_LENGTH) {
      throw new Error(`La nota no puede tener más de ${SHEET_NOTE_MAX_LENGTH} caracteres.`);
    }
    body.note = trimmedNote;
  }

  const res = handleResponse(await request(SHEET_ARRIVALS_PATH, { method: 'POST', body }));
  if (!res.ok) return res;

  return { ...res, data: normalizeSheetArrival(payload(res)) };
}

/** POST /restaurant/kitchen-meat/arrivals/{id}/void — solo con `meat.kitchen.expected`. */
export async function voidKitchenMeatArrival({ id, reason } = {}) {
  const arrivalId = positiveInt(id);
  if (arrivalId === null) throw new Error('El identificador de la llegada no es válido.');

  const motivo = typeof reason === 'string' ? reason.trim() : '';
  if (motivo.length < SHEET_REASON_MIN) {
    throw new Error(`El motivo necesita al menos ${SHEET_REASON_MIN} caracteres.`);
  }
  if (motivo.length > SHEET_REASON_MAX) {
    throw new Error(`El motivo no puede tener más de ${SHEET_REASON_MAX} caracteres.`);
  }

  return handleResponse(await request(`${SHEET_ARRIVALS_PATH}/${arrivalId}/void`, {
    method: 'POST',
    body: { reason: motivo },
  }));
}
