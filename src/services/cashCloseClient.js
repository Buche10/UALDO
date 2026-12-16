import { request } from './apiClient';
import { todayDateString, daysAgoDateString } from './dateStrings';
import { normalizeAmount } from './money';

const DECLARATION_ALIASES = new Set(['hoy', 'ayer', 'today', 'yesterday']);

/**
 * Valida si la fecha es válida para la declaración del jefe (hoy, ayer o YYYY-MM-DD).
 *
 * @param {string} fecha
 * @returns {boolean}
 */
export function isValidDeclarationDate(fecha) {
  if (typeof fecha !== 'string') return false;
  const clean = fecha.trim().toLowerCase();
  return DECLARATION_ALIASES.has(clean) || isValidDate(clean);
}

export const DIFFERENCE_CAUSES = Object.freeze([
  'error_de_conteo',
  'vuelto_mal_dado',
  'pago_no_registrado_en_runfood',
  'propina_mezclada',
  'faltante_sin_explicar',
  'otro',
]);

export const DIFFERENCE_CAUSE_LABELS = Object.freeze({
  error_de_conteo: 'Error de conteo',
  vuelto_mal_dado: 'Vuelto mal dado',
  pago_no_registrado_en_runfood: 'Pago no registrado en RunFood',
  propina_mezclada: 'Propina mezclada',
  faltante_sin_explicar: 'Faltante sin explicar',
  otro: 'Otro',
});

// Brief 70p: mensaje único del recuento, el mismo del motor (Brief 75). No lleva
// montos ni nombra un medio, para que el jefe vuelva a contar a ciegas.
export const RECOUNT_MESSAGE = 'Lo que contaste no coincide con lo vendido en RunFood. '
  + 'Vuelve a contar todo (efectivo, vouchers y transferencias) y envía de nuevo.';

// Brief 72p_fix: el PUT de la declaración solo acepta medios individuales. Los nombres
// de grupo (tarjetas, transferencias, decoracion) nunca pueden viajar como medio.
export const HEAD_DECLARABLE_MEDIA = Object.freeze([
  'credito',
  'debito',
  'diners',
  'pichincha',
  'de_una',
  'internacional',
  'decoracion_efectivo',
  'decoracion_tarjeta',
  'decoracion_transferencia',
]);

/**
 * Valida si una fecha tiene formato YYYY-MM-DD y corresponde a un día de calendario real.
 *
 * @param {string} fecha
 * @returns {boolean}
 */
export function isValidDate(fecha) {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = fecha.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const dateObj = new Date(Date.UTC(year, month - 1, day));
  return (
    dateObj.getUTCFullYear() === year &&
    dateObj.getUTCMonth() === month - 1 &&
    dateObj.getUTCDate() === day
  );
}

const REVIEW_WHITELIST = new Set([
  'efectivo_contado',
  'tarjeta_neto',
  'diners_neto',
  'pedidos_ya_neto',
  'pedidos_ya',
  'decoracion_efectivo',
  'decoracion_tarjeta',
  'decoracion_transferencia',
  'observacion',
  'confirmar',
  'forzar',
  'motivo'
]);

const NETOS_WHITELIST = new Set([
  'tarjeta_neto',
  'diners_neto',
  'pedidos_ya_neto'
]);

/**
 * Consulta la lista de los cierres más recientes (hasta 60).
 */
export async function listCloses() {
  return request('/restaurant/cash-close');
}

/**
 * Consulta el cierre de una fecha específica.
 *
 * @param {string} fecha
 */
export async function getClose(fecha) {
  if (!isValidDate(fecha)) {
    return {
      ok: false,
      status: 400,
      error: 'Fecha inválida. Debe tener formato AAAA-MM-DD y ser una fecha real.'
    };
  }

  const params = new URLSearchParams({ date: fecha });
  return request(`/restaurant/cash-close?${params.toString()}`);
}

/**
 * Revisa o completa los datos del cierre de una fecha.
 *
 * @param {string} fecha
 * @param {Object} data
 */
export async function reviewClose(fecha, data = {}) {
  if (!isValidDate(fecha)) {
    return {
      ok: false,
      status: 400,
      error: 'Fecha inválida. Debe tener formato AAAA-MM-DD y ser una fecha real.'
    };
  }

  if (data && typeof data === 'object') {
    for (const key of Object.keys(data)) {
      if (!REVIEW_WHITELIST.has(key)) {
        return {
          ok: false,
          status: 400,
          error: `Clave no permitida en revisión: ${key}`
        };
      }
    }
  }

  return request(`/restaurant/cash-close/${encodeURIComponent(fecha)}`, {
    method: 'PUT',
    body: data
  });
}

/**
 * Carga los netos reales acreditados por el banco para un día cerrado.
 *
 * @param {string} fecha
 * @param {Object} netos
 */
export async function setNetosReales(fecha, netos = {}) {
  if (!isValidDate(fecha)) {
    return {
      ok: false,
      status: 400,
      error: 'Fecha inválida. Debe tener formato AAAA-MM-DD y ser una fecha real.'
    };
  }

  if (!netos || typeof netos !== 'object') {
    return {
      ok: false,
      status: 400,
      error: 'Debes proporcionar los netos reales.'
    };
  }

  const keys = Object.keys(netos);
  let hasValidNeto = false;

  for (const key of keys) {
    if (!NETOS_WHITELIST.has(key)) {
      return {
        ok: false,
        status: 400,
        error: `Clave no permitida en netos reales: ${key}`
      };
    }
    if (netos[key] !== null && netos[key] !== undefined && netos[key] !== '') {
      hasValidNeto = true;
    }
  }

  if (!hasValidNeto) {
    return {
      ok: false,
      status: 400,
      error: 'Debes incluir al menos un neto real (tarjeta, diners o pedidos ya).'
    };
  }

  return request(`/restaurant/cash-close/${encodeURIComponent(fecha)}/netos-reales`, {
    method: 'POST',
    body: netos
  });
}

/**
 * Reabre un cierre que se encuentra cerrado, pasándolo a revisión.
 *
 * @param {string} fecha
 * @param {string} motivo
 */
export async function reopenClose(fecha, motivo) {
  if (!isValidDate(fecha)) {
    return {
      ok: false,
      status: 400,
      error: 'Fecha inválida. Debe tener formato AAAA-MM-DD y ser una fecha real.'
    };
  }

  if (!motivo || typeof motivo !== 'string' || !motivo.trim() || motivo.trim().length > 300) {
    return {
      ok: false,
      status: 400,
      error: 'El motivo de reapertura es obligatorio (hasta 300 caracteres).'
    };
  }

  return request(`/restaurant/cash-close/${encodeURIComponent(fecha)}/reabrir`, {
    method: 'POST',
    body: { motivo: motivo.trim() }
  });
}

/**
 * Registra un cierre manual para una fecha sin foto de RunFood.
 *
 * @param {Object} data
 */
export async function createManualClose(data = {}) {
  if (!data || !isValidDate(data.fecha)) {
    return {
      ok: false,
      status: 400,
      error: 'Fecha inválida para el cierre manual.'
    };
  }

  return request('/restaurant/cash-close', {
    method: 'POST',
    body: data
  });
}

/**
 * Solicita reevaluar un cierre de caja abierto contra su snapshot vigente de RunFood.
 *
 * @param {string} fecha
 * @returns {Promise<{ok: boolean, status: number, data?: any, error?: string}>}
 */
export async function reevaluateClose(fecha) {
  if (!isValidDate(fecha)) {
    return {
      ok: false,
      status: 400,
      error: 'Fecha inválida. Debe tener formato AAAA-MM-DD y ser una fecha real.'
    };
  }

  return request(`/restaurant/cash-close/${encodeURIComponent(fecha)}/reevaluar`, {
    method: 'POST'
  });
}

/**
 * Consulta la declaración del cierre de caja para el jefe de salón.
 *
 * @param {string} fecha
 * @returns {Promise<{ok: boolean, status: number, data?: any, error?: string}>}
 */
export async function getDeclaration(fecha) {
  if (!isValidDeclarationDate(fecha)) {
    return {
      ok: false,
      status: 400,
      error: 'Fecha inválida. Debe ser hoy, ayer o tener formato AAAA-MM-DD.'
    };
  }

  const res = await request(`/restaurant/cash-close/${encodeURIComponent(fecha)}/declaracion`);

  // 404: el cierre del día todavía no existe porque la caja no llegó de
  // RunFood. No es un error del jefe: la vista le explica qué hacer.
  if (!res.ok && res.status === 404) {
    return { ok: false, status: 404, notReady: true };
  }

  if (res.ok) {
    const raw = res.data?.data ?? res.data;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const normalized = {
        ...raw,
        runfood_recibido: raw.runfood_recibido === undefined ? true : Boolean(raw.runfood_recibido),
      };
      return {
        ...res,
        data: res.data?.data ? { ...res.data, data: normalized } : normalized,
      };
    }
  }

  return res;
}

/**
 * Envía la declaración del cierre de caja por el jefe de salón.
 *
 * @param {string} fecha
 * @param {Object} data
 * @returns {Promise<{ok: boolean, status: number, isRecount?: boolean, recount?: boolean, message?: string, data?: any, error?: string}>}
 */
export async function submitDeclaration(fecha, data = {}) {
  if (!isValidDeclarationDate(fecha)) {
    return {
      ok: false,
      status: 400,
      error: 'Fecha inválida. Debe ser hoy, ayer o tener formato AAAA-MM-DD.'
    };
  }

  const normalizedCash = normalizeAmount(data?.efectivo_contado);
  if (normalizedCash === null) {
    return {
      ok: false,
      status: 400,
      error: 'El monto de efectivo contado es obligatorio y debe ser válido.'
    };
  }

  const normalizedPropinas = normalizeAmount(data?.propinas);
  if (normalizedPropinas === null) {
    return {
      ok: false,
      status: 400,
      error: 'El monto de propinas es obligatorio y debe ser válido.'
    };
  }

  const payload = {
    efectivo_contado: normalizedCash,
    propinas: normalizedPropinas
  };

  if (Array.isArray(data?.medios)) {
    const cleanMedios = [];
    for (const m of data.medios) {
      if (!m || typeof m.medio !== 'string') {
        return {
          ok: false,
          status: 400,
          error: 'Cada medio de pago debe incluir un identificador y un monto válido.'
        };
      }
      if (!HEAD_DECLARABLE_MEDIA.includes(m.medio)) {
        return {
          ok: false,
          status: 400,
          error: 'Medio de pago no válido.'
        };
      }
      const normalizedMonto = normalizeAmount(m?.monto);
      if (normalizedMonto === null) {
        return {
          ok: false,
          status: 400,
          error: 'Cada medio de pago debe incluir un identificador y un monto válido.'
        };
      }
      cleanMedios.push({ medio: m.medio, monto: normalizedMonto });
    }
    payload.medios = cleanMedios;
  }

  if (data?.difference_cause) {
    if (!DIFFERENCE_CAUSES.includes(data.difference_cause)) {
      return {
        ok: false,
        status: 400,
        error: 'Causa de diferencia inválida.'
      };
    }
    payload.difference_cause = data.difference_cause;
  }

  if (data?.difference_explanation !== undefined && data?.difference_explanation !== null) {
    if (
      typeof data.difference_explanation !== 'string' ||
      data.difference_explanation.length > 500 ||
      /<[^>]*>/.test(data.difference_explanation)
    ) {
      return {
        ok: false,
        status: 400,
        error: 'La explicación debe ser texto de hasta 500 caracteres sin etiquetas HTML.'
      };
    }
    if (data.difference_explanation.trim()) {
      payload.difference_explanation = data.difference_explanation.trim();
    }
  }

  const res = await request(`/restaurant/cash-close/${encodeURIComponent(fecha)}/declaracion`, {
    method: 'PUT',
    body: payload
  });

  if (res.status === 409 && (res.data?.code === 'recount' || res.data?.error === 'recount')) {
    // Brief 70p: el recuento se maneja sin montos. No se copia la diferencia, aunque
    // un motor antiguo todavía la envíe, para que el conteo siga siendo a ciegas.
    return {
      ok: false,
      status: 409,
      isRecount: true,
      recount: true,
      message: res.data?.message || res.error || RECOUNT_MESSAGE,
      error: res.data?.message || res.error || RECOUNT_MESSAGE,
      medio: res.data?.medio,
      data: res.data
    };
  }

  if (res.ok && res.data?.status === 'esperando_runfood') {
    return {
      ...res,
      waitingRunfood: true,
      statusText: 'esperando_runfood',
      message: res.data?.message || 'Guardé tu conteo. Ualdo lo compara cuando llegue el cierre de RunFood.',
    };
  }

  return res;
}

/**
 * Consulta la configuración de cierre de caja (jefe de salón, recordatorio y escalamiento).
 *
 * @returns {Promise<{ok: boolean, status: number, data?: any, error?: string}>}
 */
export async function getCashCloseSettings() {
  return request('/restaurant/cash-close/settings');
}

/**
 * Actualiza la configuración de cierre de caja.
 *
 * @param {Object} data
 * @returns {Promise<{ok: boolean, status: number, data?: any, error?: string}>}
 */
export async function updateCashCloseSettings(data = {}) {
  if (!data || typeof data !== 'object') {
    return {
      ok: false,
      status: 400,
      error: 'Datos de configuración inválidos.'
    };
  }

  const payload = {};
  if (data.head_declaration !== undefined) {
    if (typeof data.head_declaration !== 'boolean') {
      return {
        ok: false,
        status: 400,
        error: 'head_declaration debe ser booleano.'
      };
    }
    payload.head_declaration = data.head_declaration;
  }

  const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (data.reminder_time !== undefined) {
    if (typeof data.reminder_time !== 'string' || !timeRegex.test(data.reminder_time) || data.reminder_time > '23:45') {
      return {
        ok: false,
        status: 400,
        error: 'La hora del recordatorio debe tener formato HH:MM y ser como máximo 23:45.'
      };
    }
    payload.reminder_time = data.reminder_time;
  }

  if (data.escalation_time !== undefined) {
    if (typeof data.escalation_time !== 'string' || !timeRegex.test(data.escalation_time) || data.escalation_time > '23:45') {
      return {
        ok: false,
        status: 400,
        error: 'La hora límite debe tener formato HH:MM y ser como máximo 23:45.'
      };
    }
    payload.escalation_time = data.escalation_time;
  }

  if (Object.keys(payload).length === 0) {
    return {
      ok: false,
      status: 400,
      error: 'No se enviaron campos de configuración para actualizar.'
    };
  }

  return request('/restaurant/cash-close/settings', {
    method: 'PUT',
    body: payload
  });
}

export const OUTFLOW_KINDS = Object.freeze([
  { value: 'pago_efectivo', label: 'Gasto en efectivo', requiresCounterparty: true },
  { value: 'caja_chica', label: 'Reposición de caja chica', requiresCounterparty: false },
  { value: 'gasto_caja_chica', label: 'Gasto de caja chica', requiresCounterparty: true },
  { value: 'a_justificar', label: 'A justificar en compras', requiresCounterparty: false },
  { value: 'adelanto_personal', label: 'Adelanto de personal', requiresCounterparty: true },
  { value: 'deposito', label: 'Depósito', requiresCounterparty: false }
]);

export const REQUIRED_OUTFLOW_COUNTERPARTY_KINDS = new Set(
  OUTFLOW_KINDS.filter((k) => k.requiresCounterparty).map((k) => k.value)
);

/**
 * Normaliza una salida de caja recibida en la declaración del jefe (Brief 72p).
 */
export function normalizeOutflow(item) {
  if (!item || typeof item !== 'object') return null;
  const montoNum = Number(item.monto);
  return {
    id: item.id,
    tipo: typeof item.tipo === 'string' ? item.tipo : '',
    etiqueta: typeof item.etiqueta === 'string' && item.etiqueta ? item.etiqueta : (item.tipo || ''),
    a_quien: typeof item.a_quien === 'string' ? item.a_quien : '',
    monto: Number.isFinite(montoNum) ? montoNum : 0,
    nota: typeof item.nota === 'string' ? item.nota : '',
    registrado_por: typeof item.registrado_por === 'string' ? item.registrado_por : '',
    hora: typeof item.hora === 'string' ? item.hora : '',
    es_mio: Boolean(item.es_mio)
  };
}

/**
 * Normaliza la lista de salidas de caja.
 */
export function normalizeOutflows(list) {
  if (!Array.isArray(list)) return [];
  return list.map(normalizeOutflow).filter(Boolean);
}

/**
 * Registra una salida de caja desde el cierre del jefe (Brief 72p).
 */
export async function createCashOutflow(payload = {}, clientUuid = '') {
  const { business_date, kind, counterparty = '', amount, note = '' } = payload;

  if (!isValidDate(business_date)) {
    return { ok: false, status: 400, error: 'Fecha inválida para la salida de caja.' };
  }

  const validKinds = new Set(OUTFLOW_KINDS.map((k) => k.value));
  if (!validKinds.has(kind)) {
    return { ok: false, status: 400, error: 'Tipo de salida inválido.' };
  }

  const trimmedCounterparty = typeof counterparty === 'string' ? counterparty.trim() : '';
  if (REQUIRED_OUTFLOW_COUNTERPARTY_KINDS.has(kind) && !trimmedCounterparty) {
    return {
      ok: false,
      status: 400,
      error: 'Indica a quién corresponde esta salida.',
      fieldErrors: { counterparty: 'Este campo es obligatorio para este tipo de salida.' }
    };
  }

  if (trimmedCounterparty.length > 120) {
    return {
      ok: false,
      status: 400,
      error: 'El campo "A quién" no debe superar 120 caracteres.',
      fieldErrors: { counterparty: 'Máximo 120 caracteres.' }
    };
  }

  const normAmount = normalizeAmount(amount, true);
  if (!normAmount) {
    return {
      ok: false,
      status: 400,
      error: 'El monto debe ser mayor que 0 y tener máximo 2 decimales.',
      fieldErrors: { amount: 'Ingresa un monto mayor que 0 (máximo 2 decimales).' }
    };
  }

  const trimmedNote = typeof note === 'string' ? note.trim() : '';
  if (trimmedNote.length > 200) {
    return {
      ok: false,
      status: 400,
      error: 'La nota no debe superar 200 caracteres.',
      fieldErrors: { note: 'Máximo 200 caracteres.' }
    };
  }

  const body = {
    business_date,
    kind,
    counterparty: trimmedCounterparty,
    amount: normAmount,
    note: trimmedNote
  };

  const uuid = clientUuid || payload.client_uuid;
  if (uuid) {
    body.client_uuid = uuid;
  }

  return request('/restaurant/cash-movements', { method: 'POST', body });
}

/**
 * Anula una salida de caja registrada por el jefe (Brief 72p).
 */
export async function voidCashOutflow(id, motivo) {
  const parsedId = Number(id);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return { ok: false, status: 400, error: 'ID de salida inválido.' };
  }

  const cleanMotivo = typeof motivo === 'string' ? motivo.trim() : '';
  if (cleanMotivo.length < 3 || cleanMotivo.length > 200) {
    return { ok: false, status: 400, error: 'El motivo de anulación debe tener entre 3 y 200 caracteres.' };
  }

  return request(`/restaurant/cash-movements/${parsedId}/anular`, {
    method: 'POST',
    body: { motivo: cleanMotivo }
  });
}

function toFiniteNumberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizePettyCashMovement(item) {
  if (!item || typeof item !== 'object') return null;
  const monto = Number(item.monto);
  return {
    id: item.id,
    tipo: item.tipo === 'ingreso' ? 'ingreso' : 'egreso',
    detalle: typeof item.detalle === 'string' ? item.detalle : '',
    monto: Number.isFinite(monto) ? monto : 0,
    registrado_por: typeof item.registrado_por === 'string' ? item.registrado_por : '',
    hora: typeof item.hora === 'string' ? item.hora : '',
    es_mio: Boolean(item.es_mio),
  };
}

/**
 * Consulta el resumen del día de caja chica (Brief 74p).
 *
 * @param {string} fecha 'hoy', 'ayer' o AAAA-MM-DD
 */
export async function getPettyCashDay(fecha = 'hoy') {
  if (!isValidDeclarationDate(fecha)) {
    return {
      ok: false,
      status: 400,
      error: 'Fecha inválida. Debe ser hoy, ayer o tener formato AAAA-MM-DD.',
    };
  }

  const resolvedDate = fecha === 'hoy'
    ? todayDateString()
    : (fecha === 'ayer' ? daysAgoDateString(1) : fecha);

  const res = await request(`/restaurant/petty-cash/day?date=${encodeURIComponent(resolvedDate)}`);
  if (!res.ok) {
    return res;
  }

  const raw = res.data?.data ?? res.data;
  if (
    !raw ||
    typeof raw !== 'object' ||
    Array.isArray(raw) ||
    typeof raw.configurado !== 'boolean' ||
    !Array.isArray(raw.movimientos)
  ) {
    return {
      ok: false,
      status: res.status || 500,
      error: 'No se pudo leer la caja chica.',
    };
  }

  return {
    ok: true,
    status: res.status || 200,
    data: {
      fecha: typeof raw.fecha === 'string' ? raw.fecha : resolvedDate,
      configurado: raw.configurado,
      saldoAnterior: raw.configurado ? toFiniteNumberOrNull(raw.saldo_anterior) : null,
      ingresos: raw.configurado ? toFiniteNumberOrNull(raw.ingresos) : null,
      egresos: raw.configurado ? toFiniteNumberOrNull(raw.egresos) : null,
      saldo: raw.configurado ? toFiniteNumberOrNull(raw.saldo) : null,
      movimientos: raw.movimientos.map(normalizePettyCashMovement).filter(Boolean),
      mensaje: typeof raw.mensaje === 'string' ? raw.mensaje : '',
    },
  };
}
