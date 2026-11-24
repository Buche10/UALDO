/**
 * Fechas locales en formato AAAA-MM-DD (Brief 48p, sección 4b).
 *
 * Un solo lugar para las fechas que antes vivían en el cliente de horas extra.
 */

function pad(value) {
  return String(value).padStart(2, '0');
}

/**
 * Fecha local de hoy (o de la referencia) en formato AAAA-MM-DD.
 *
 * @param {Date} [referenceDate]
 * @returns {string}
 */
export function todayDateString(referenceDate = new Date()) {
  const date = new Date(referenceDate);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Fecha local de hace n días (o respecto a la referencia) en formato AAAA-MM-DD.
 *
 * @param {number} days
 * @param {Date} [referenceDate]
 * @returns {string}
 */
export function daysAgoDateString(days, referenceDate = new Date()) {
  const date = new Date(referenceDate);
  date.setDate(date.getDate() - (Number(days) || 0));
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
