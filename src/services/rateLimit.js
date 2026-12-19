/**
 * Pausa del cliente cuando el motor responde 429 (demasiadas consultas).
 *
 * - El motor indica en `Retry-After` cuántos segundos esperar. Si la cabecera
 *   no llega o no se puede leer, se espera DEFAULT_WAIT_SECONDS.
 * - La pausa se guarda por grupo de rutas (los dos primeros tramos de la ruta,
 *   por ejemplo `/restaurant/sales`): durante la pausa, las consultas de ese
 *   grupo no salen al motor y devuelven el mismo aviso, para no alargar el
 *   bloqueo con cada "Reintentar". Las demás pantallas siguen funcionando.
 */

export const DEFAULT_WAIT_SECONDS = 30;
export const MAX_WAIT_SECONDS = 300;

const pausedUntil = new Map();

/**
 * Grupo de rutas al que se aplica la pausa.
 *
 * @param {string} path Ruta relativa al API, con o sin consulta.
 * @returns {string}
 */
export function rateLimitGroup(path) {
  const clean = String(path || '').split('?')[0].replace(/^\/+/, '');
  const parts = clean.split('/').filter(Boolean);
  return `/${parts.slice(0, 2).join('/')}`;
}

/**
 * Lee `Retry-After` (segundos o fecha HTTP) y lo acota.
 *
 * @param {string|null} headerValue
 * @param {number} [now]
 * @returns {number} Segundos de espera, entero entre 1 y MAX_WAIT_SECONDS.
 */
export function parseRetryAfter(headerValue, now = Date.now()) {
  if (headerValue === null || headerValue === undefined || headerValue === '') {
    return DEFAULT_WAIT_SECONDS;
  }
  let seconds = Number(headerValue);
  if (!Number.isFinite(seconds)) {
    const date = Date.parse(headerValue);
    seconds = Number.isNaN(date) ? DEFAULT_WAIT_SECONDS : (date - now) / 1000;
  }
  return Math.min(Math.max(Math.ceil(seconds), 1), MAX_WAIT_SECONDS);
}

/**
 * Mensaje para el usuario con los segundos que faltan.
 *
 * @param {number} seconds
 * @returns {string}
 */
export function rateLimitMessage(seconds) {
  return `Hay demasiadas consultas seguidas. Espera ${seconds} s y vuelve a intentar.`;
}

/**
 * Registra la pausa de un grupo a partir de la respuesta 429.
 *
 * @param {string} path
 * @param {string|null} retryAfterHeader
 * @param {number} [now]
 * @returns {number} Segundos de espera.
 */
export function startRateLimitPause(path, retryAfterHeader, now = Date.now()) {
  const seconds = parseRetryAfter(retryAfterHeader, now);
  pausedUntil.set(rateLimitGroup(path), now + seconds * 1000);
  return seconds;
}

/**
 * Segundos que faltan de pausa para la ruta, o 0 si puede consultar.
 *
 * @param {string} path
 * @param {number} [now]
 * @returns {number}
 */
export function remainingPauseSeconds(path, now = Date.now()) {
  const group = rateLimitGroup(path);
  const until = pausedUntil.get(group);
  if (!until) return 0;
  if (until <= now) {
    pausedUntil.delete(group);
    return 0;
  }
  return Math.ceil((until - now) / 1000);
}

/**
 * Respuesta de error uniforme para una consulta en pausa.
 *
 * @param {number} seconds
 * @returns {{ ok: false, status: 429, error: string, retryAfter: number, isRateLimited: true }}
 */
export function rateLimitedResult(seconds) {
  return {
    ok: false,
    status: 429,
    error: rateLimitMessage(seconds),
    retryAfter: seconds,
    isRateLimited: true,
  };
}

/** Solo para pruebas y cierre de sesión: borra todas las pausas. */
export function clearRateLimitPauses() {
  pausedUntil.clear();
}
