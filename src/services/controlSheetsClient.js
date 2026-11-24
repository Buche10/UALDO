import { request } from './apiClient';
import {
  DATE_REGEX,
  normalizeControlSheets,
  normalizeEntries,
  normalizePersonEntries,
  normalizeSheetDay,
  positiveInt,
} from './controlSheetNormalizers';

export {
  normalizeControlSheets,
  normalizeEntries,
  normalizePersonEntries,
  normalizeSheetDay,
} from './controlSheetNormalizers';

/**
 * Cliente de planillas de control y de lo anotado por el equipo (Brief 48p,
 * vuelta 1). Contrato: Briefs 59 y 59_fix del motor.
 */

export const CONTROL_SHEETS_PATH = '/inventory/control-sheets';
export const CONTROL_SHEETS_FORBIDDEN_MESSAGE = 'No tienes permiso para ver lo que anotó el equipo.';

const MAX_RANGE_DAYS = 31;
const DAY_MS = 24 * 60 * 60 * 1000;

const text = (value) => (typeof value === 'string' && value.trim() !== '' ? value : null);

function forbidden(res) {
  return { ...res, ok: false, error: CONTROL_SHEETS_FORBIDDEN_MESSAGE };
}

function invalidDate(field = 'La fecha') {
  return { ok: false, status: 400, error: `${field} debe tener formato AAAA-MM-DD.` };
}

/** GET /inventory/control-sheets */
export async function getControlSheets() {
  const res = await request(CONTROL_SHEETS_PATH);
  if (res.status === 403) return forbidden(res);
  if (!res.ok) return res;

  return { ...res, data: normalizeControlSheets(res.data?.data) };
}

/** GET /inventory/control-sheets/day?date=&sheet= */
export async function getSheetDay(date, sheetCode) {
  if (!DATE_REGEX.test(String(date || ''))) return invalidDate();

  const params = new URLSearchParams({ date: String(date) });
  const code = text(sheetCode);
  if (code) params.set('sheet', code);

  const res = await request(`${CONTROL_SHEETS_PATH}/day?${params.toString()}`);
  if (res.status === 403) return forbidden(res);
  if (!res.ok) return res;

  return { ...res, data: normalizeSheetDay(res.data?.data), meta: res.data?.meta || {} };
}

/** GET /inventory/control-sheets/entries?count_id=&item_id= */
export async function getEntries(countId, itemId) {
  const count = positiveInt(countId);
  const item = positiveInt(itemId);
  if (count === null || item === null) {
    return { ok: false, status: 400, error: 'Indica el cierre y el producto del historial.' };
  }

  const params = new URLSearchParams({ count_id: String(count), item_id: String(item) });
  const res = await request(`${CONTROL_SHEETS_PATH}/entries?${params.toString()}`);
  if (res.status === 403) return forbidden(res);
  if (!res.ok) return res;

  return { ...res, data: normalizeEntries(res.data?.data), meta: res.data?.meta || {} };
}

/** GET /inventory/control-sheets/by-person?user_id=&from=&to=&page= */
export async function getByPerson(userId, from, to, page = 1) {
  const worker = positiveInt(userId);
  if (worker === null) {
    return { ok: false, status: 400, error: 'Elige a una persona del equipo.' };
  }
  if (!DATE_REGEX.test(String(from || ''))) return invalidDate('La fecha inicial');
  if (!DATE_REGEX.test(String(to || ''))) return invalidDate('La fecha final');
  if (from > to) {
    return { ok: false, status: 400, error: 'La fecha inicial no puede ser posterior a la fecha final.' };
  }
  if (Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1 > MAX_RANGE_DAYS) {
    return { ok: false, status: 400, error: 'El rango de fechas no puede superar los 31 días.' };
  }

  const params = new URLSearchParams({ user_id: String(worker), from: String(from), to: String(to) });
  if (positiveInt(page) !== null) params.set('page', String(Number(page)));

  const res = await request(`${CONTROL_SHEETS_PATH}/by-person?${params.toString()}`);
  if (res.status === 403) return forbidden(res);
  if (!res.ok) return res;

  return { ...res, data: normalizePersonEntries(res.data?.data), meta: res.data?.meta || {} };
}
