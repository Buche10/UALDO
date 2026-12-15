import { WITHDRAWAL_MAX_QUANTITY } from '../../services/kitchenMeatClient';

/**
 * Reglas puras de la pestaña Carnes (Brief 67p): cantidades para mostrar,
 * validación del retiro y textos del resultado.
 */

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const INTEGER_REGEX = /^\d+$/;
const INVALID_QUANTITY_MESSAGE = `La cantidad debe ser un número entero de 1 a ${WITHDRAWAL_MAX_QUANTITY}.`;

/** Cantidad para mostrar: sin ceros a la derecha; vacío si el motor no la envió. */
export function formatQuantity(quantity) {
  if (!quantity || quantity.valor === null || quantity.valor === undefined) return '';
  return String(quantity.valor);
}

/** Cantidad con signo explícito (+ o -) para historial y merma. */
export function formatSignedQuantity(quantity) {
  const value = formatQuantity(quantity);
  if (value === '') return '';
  return Number(quantity.valor) > 0 ? `+${value}` : value;
}

/** Devuelve true si una fecha AAAA-MM-DD es válida y real. */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !DATE_REGEX.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** AAAA-MM-DD a DD/MM/AAAA para leer; una fecha rara se devuelve tal cual. */
export function formatDisplayDate(value) {
  if (!isValidIsoDate(value)) return value || '';
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

/** Fecha válida y no futura, o hoy. */
export function resolveBoardDate(value, today) {
  return isValidIsoDate(value) && value <= today ? value : today;
}

/** Restas días a una fecha AAAA-MM-DD sin depender de la zona horaria local. */
function shiftIsoDate(value, days) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

/**
 * Fecha de la planilla: solo hoy o ayer, que es lo que acepta el motor.
 * Cualquier otra cosa cae en hoy.
 */
export function resolveSheetDate(value, today) {
  if (!isValidIsoDate(value) || !isValidIsoDate(today)) return today;
  return value === today || value === shiftIsoDate(today, 1) ? value : today;
}

/**
 * Valida lo escrito por el cocinero contra lo que hay en bodega.
 * Solo limita por saldo cuando el corte trae saldo: la planilla del Brief 71p no
 * lo muestra, y ahí decide el motor con su mensaje por línea.
 *
 * @param {Object<string, string>} entries  Texto de cada campo por id del corte.
 * @param {Array<Object>} cuts  Cortes de la tabla o de la planilla.
 * @returns {{ lines: Array<{inventory_item_id: number, quantity: number}>, errors: Object<number, string> }}
 */
export function validateWithdrawalQuantities(entries, cuts) {
  const available = new Map(cuts.map((cut) => [cut.inventory_item_id, cut.en_bodega]));
  const lines = [];
  const errors = {};

  Object.entries(entries).forEach(([rawId, raw]) => {
    const itemId = Number(rawId);
    const value = String(raw ?? '').trim();
    if (value === '') return;

    if (!INTEGER_REGEX.test(value) || Number(value) < 1 || Number(value) > WITHDRAWAL_MAX_QUANTITY) {
      errors[itemId] = INVALID_QUANTITY_MESSAGE;
      return;
    }

    const quantity = Number(value);
    const stockValue = stockNumber(available.get(itemId));

    if (stockValue !== null && quantity > stockValue) {
      errors[itemId] = `En bodega figuran ${stockValue} pedazos.`;
      return;
    }

    lines.push({ inventory_item_id: itemId, quantity });
  });

  return { lines, errors };
}

/** Saldo de bodega como número, o null cuando el motor no lo manda. */
function stockNumber(stock) {
  const value = stock?.valor;
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** "Listo. Sacaste de bodega: 10 Lomo, 6 Picaña." */
export function formatWithdrawalNotice(lines, cuts) {
  const names = new Map(cuts.map((cut) => [cut.inventory_item_id, cut.nombre ?? 'Corte']));
  const parts = lines.map((line) => `${line.quantity} ${names.get(line.inventory_item_id) ?? 'Corte'}`);
  return `Listo. Sacaste de bodega: ${parts.join(', ')}.`;
}

/** "Estos platos se vendieron ayer sin receta y su carne no se restó: ..." */
export function formatSinRecetaNotice(plates) {
  const parts = plates.map((plate) => {
    const name = plate.descripcion ?? plate.codigo ?? 'Plato sin nombre';
    const quantity = formatQuantity(plate.cantidad);
    return quantity === '' ? name : `${name} (${quantity})`;
  });
  return `Estos platos se vendieron ayer sin receta y su carne no se restó: ${parts.join(', ')}.`;
}

/**
 * Une los mensajes 422 del motor con el corte de la línea enviada.
 * Los campos que no son de una línea (lines.N....) quedan con itemId null.
 *
 * @param {Array<{campo: string, mensajes: string[]}>} lineErrors
 * @param {Array<{inventory_item_id: number}>} sentLines
 */
export function attachLineErrors(lineErrors, sentLines) {
  const attached = new Map();
  const general = [];

  lineErrors.forEach(({ campo, mensajes }) => {
    const match = typeof campo === 'string' ? campo.match(/^lines\.(\d+)\./) : null;
    const sent = match ? sentLines[Number(match[1])] : null;
    const itemId = sent ? sent.inventory_item_id : null;

    if (itemId === null) {
      general.push(...mensajes);
      return;
    }
    attached.set(itemId, [...(attached.get(itemId) || []), ...mensajes]);
  });

  return { byItem: attached, general };
}
