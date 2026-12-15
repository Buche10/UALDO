/**
 * Utilidades de la declaración a ciegas del jefe de salón (Brief 72p_fix).
 * El motor manda, por cada grupo, la lista de sus medios individuales
 * (Brief 77_fix); la app no guarda una copia de esa agrupación.
 */

export const GRUPO_EFECTIVO = 'efectivo';

// Mensaje cuando el motor todavía no manda la lista de medios del grupo.
export const MOTOR_SIN_LISTA = 'Actualiza Ualdo para declarar este cierre.';

/**
 * Convierte el texto del jefe en número. Devuelve null si no es un monto.
 *
 * @param {string|number|null|undefined} raw
 * @returns {number|null}
 */
export function parseDec(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = parseFloat(String(raw).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/**
 * Medios individuales que el motor puso dentro del grupo.
 *
 * @param {Object} grupo
 * @returns {Array<{medio: string, etiqueta?: string, declarado?: number|null}>}
 */
export function mediosDelGrupo(grupo) {
  if (!Array.isArray(grupo?.medios)) return [];
  return grupo.medios.filter((m) => m && typeof m.medio === 'string');
}

/**
 * Valor inicial de cada medio: lo que el jefe declaró antes, y nada más.
 *
 * @param {Array<Object>} grupos
 * @param {(item: Object) => string} valorInicial
 * @returns {Object<string, string>}
 */
export function montarValoresIniciales(grupos, valorInicial) {
  const inicial = {};
  for (const grupo of grupos) {
    for (const medio of mediosDelGrupo(grupo)) {
      inicial[medio.medio] = valorInicial(medio);
    }
  }
  return inicial;
}

/**
 * Arma el "medios" del PUT: un elemento por medio del motor, con 0.00 si el
 * jefe lo dejó vacío. Nunca lleva nombres de grupo.
 *
 * @param {Array<Object>} grupos
 * @param {Object<string, string>} valores
 * @returns {Array<{medio: string, monto: string}>}
 */
export function mediosDelEnvio(grupos, valores) {
  const envio = [];
  for (const grupo of grupos) {
    for (const medio of mediosDelGrupo(grupo)) {
      const valor = valores?.[medio.medio];
      envio.push({
        medio: medio.medio,
        monto: valor === '' || valor === null || valor === undefined ? '0.00' : valor,
      });
    }
  }
  return envio;
}

/**
 * Grupos a los que el motor todavía no les puso lista de medios.
 *
 * @param {Array<Object>} grupos
 * @returns {Array<Object>}
 */
export function gruposSinLista(grupos) {
  return grupos.filter((g) => mediosDelGrupo(g).length === 0);
}

/**
 * Etiqueta y colores del estado del cierre en la pantalla del jefe.
 *
 * @param {string} estado
 * @returns {{label: string, style: Object}}
 */
export function getDeclarationBadge(estado) {
  if (estado === 'cerrado') {
    return {
      label: 'Cerrado',
      style: { background: 'var(--success-soft)', color: 'var(--success)', border: '1px solid var(--border-success)' },
    };
  }
  if (estado === 'revision') {
    return {
      label: 'En revisión',
      style: { background: 'var(--warning-soft)', color: 'var(--warning)', border: '1px solid var(--border-warning)' },
    };
  }
  if (estado === 'esperando_runfood') {
    return {
      label: 'Esperando a RunFood',
      style: { background: 'var(--surface-soft)', color: 'var(--text-muted)', border: '1px solid var(--border-glass)' },
    };
  }
  return {
    label: 'Por declarar',
    style: { background: 'var(--surface-soft)', color: 'var(--text-muted)', border: '1px solid var(--border-glass)' },
  };
}
