import { can, ABILITIES, canOpenCashTab, canOpenMeatTab, canOpenMoreMenu } from './permissions';
import { getStoredUser } from './apiClient';
import { todayDateString } from './dateStrings';
import { isValidIsoDate } from '../components/kitchenMeat/kitchenMeatHelpers';

/**
 * Lista blanca de pantallas de navegación para avisos del motor.
 * Solo pantallas reconocidas en la PWA de Ualdo:
 * - 'inventario': pestaña Más, subvista Inventario (o 'daily_close', 'withdrawals', 'overtime', 'incidents' o 'assets' según params.subView).
 * - 'pedido' o 'pedidos': pestaña Más, subvista Pedidos; con `params.id` se
 *   abre el detalle de ese pedido (Brief 22p).
 * - 'cierre_caja': pestaña Más, subvista Caja (CashCloseView) o Declaración (Brief 35p).
 * - 'chat': pestaña Ualdo (Brief 42p).
 * - 'daily_close': pestaña Más, subvista Cierre del día (Brief 31p).
 * - 'retiros' o 'withdrawals': pestaña Más, subvista Retiros de bodega (Brief 32p).
 * - 'overtime' o 'horas_extra': pestaña Más, subvista Horas extra (Brief 36p).
 * - 'incidencia' o 'incidencias': pestaña Más, subvista Incidencias (Brief 37p).
 * - 'assets' o 'activos': pestaña Más, subvista Vajilla y equipos (Brief 38p).
 * - 'reserva': pestaña Más, subvista Reservas; con `params.id` abre el
 *   detalle y sin id abre la agenda del día (Brief 39p).
 * - 'mesas_abiertas': pestaña Más. Con `cash.review` y `params.fecha` abre el
 *   detalle del cierre de esa fecha; en otro caso abre Mesas abiertas (Brief 47p).
 * - 'ajustes_runfood': pestaña Más, subvista Ajustes de RunFood; con
 *   `params.fecha` abre la hoja de esa fecha (Brief 48p).
 * - 'carnes_cocina': pestaña Carnes; con `params.fecha` válido abre esa fecha,
 *   si la fecha no es válida abre hoy (Brief 67p).
 * - 'ingresos': pestaña Más, subvista Ingresos; con `params.id` abre el detalle
 *   de ese ingreso y con `params.fecha` filtra "Por aprobar" (Brief 63p).
 *
 * Brief 73p: solo la dueña y la administración tienen la pestaña "Más". Para
 * los demás cargos, cualquier pantalla que lleve a "Más" abre el chat de Ualdo,
 * salvo 'cierre_caja' que lleva al jefe de salón a la pestaña 'caja'.
 * 'carnes_cocina' abre Carnes solo si el usuario tiene acceso a Carnes.
 */
export const ALLOWED_SCREENS = new Set([
  'inventario',
  'pedido',
  'pedidos',
  'cierre_caja',
  'chat',
  'daily_close',
  'retiros',
  'withdrawals',
  'overtime',
  'horas_extra',
  'incidencia',
  'incidencias',
  'assets',
  'activos',
  'reserva',
  'mesas_abiertas',
  'ajustes_runfood',
  'diferencias_runfood',
  'carnes_cocina',
  'ingresos',
]);

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const ALLOWED_SUBVIEWS = new Set(['daily_close', 'inventory', 'withdrawals', 'retiros', 'overtime', 'incidents', 'assets', 'open_tables']);
const ALLOWED_TABS = new Set(['catalog', 'catalogo', 'count', 'conteo', 'report', 'reporte']);
const ALLOWED_OVERTIME_STATUSES = new Set(['pending', 'approved', 'rejected']);

/**
 * Valida y filtra los parámetros de una acción de aviso.
 * Solo se admiten enteros positivos, fechas YYYY-MM-DD, meses YYYY-MM o subvistas en lista blanca.
 * NUNCA se permiten URLs ni cadenas arbitrarias.
 */
export const sanitizeActionParams = (params) => {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    return {};
  }

  const clean = {};
  for (const [key, val] of Object.entries(params)) {
    if (typeof val === 'number' && Number.isInteger(val) && val > 0) {
      clean[key] = val;
    } else if (typeof val === 'string') {
      const trimmed = val.trim();
      if (/^\d+$/.test(trimmed)) {
        clean[key] = parseInt(trimmed, 10);
      } else if (DATE_REGEX.test(trimmed)) {
        clean[key] = trimmed;
      } else if ((key === 'mes' || key === 'month') && MONTH_REGEX.test(trimmed)) {
        clean[key] = trimmed;
      } else if (key === 'subView' && ALLOWED_SUBVIEWS.has(trimmed.toLowerCase())) {
        clean.subView = trimmed.toLowerCase() === 'retiros' ? 'withdrawals' : trimmed.toLowerCase();
      } else if (key === 'tab' && ALLOWED_TABS.has(trimmed.toLowerCase())) {
        clean.tab = trimmed.toLowerCase();
      } else if (key === 'status' && ALLOWED_OVERTIME_STATUSES.has(trimmed.toLowerCase())) {
        clean.status = trimmed.toLowerCase();
      }
    }
  }
  return clean;
};

/**
 * Resuelve el destino de navegación por pantalla, sin mirar la pestaña "Más".
 * Devuelve null si la pantalla no está en la lista blanca.
 *
 * @param {Object} action { screen, params }
 * @param {Object} explicitParams
 * @param {Object|null} userContext
 * @returns {{ tab: string, subView?: string, params?: Object } | null}
 */
const resolveScreenRoute = (action, explicitParams = {}, userContext = null) => {
  if (!action) {
    return null;
  }

  let screen = '';
  let rawParams = explicitParams;

  if (typeof action === 'string') {
    screen = action.trim().toLowerCase();
  } else if (typeof action === 'object') {
    screen = typeof action.screen === 'string' ? action.screen.trim().toLowerCase() : '';
    rawParams = action.params || explicitParams;
  }

  if (!ALLOWED_SCREENS.has(screen)) {
    return null;
  }

  const cleanParams = sanitizeActionParams(rawParams);

  switch (screen) {
    case 'inventario': {
      let subView = 'inventory';
      if (cleanParams.subView === 'daily_close') {
        subView = 'daily_close';
      } else if (cleanParams.subView === 'withdrawals' || cleanParams.subView === 'retiros') {
        subView = 'withdrawals';
      } else if (cleanParams.subView === 'overtime') {
        subView = 'overtime';
      } else if (cleanParams.subView === 'incidents') {
        subView = 'incidents';
      } else if (cleanParams.subView === 'assets') {
        subView = 'assets';
      }
      return { tab: 'mas', subView, params: cleanParams };
    }

    case 'daily_close':
      return { tab: 'mas', subView: 'daily_close', params: cleanParams };

    case 'retiros':
    case 'withdrawals':
      return { tab: 'mas', subView: 'withdrawals', params: cleanParams };

    case 'overtime':
    case 'horas_extra':
      return { tab: 'mas', subView: 'overtime', params: cleanParams };

    case 'incidencia':
    case 'incidencias':
      return { tab: 'mas', subView: 'incidents', params: cleanParams };

    case 'assets':
    case 'activos':
      return { tab: 'mas', subView: 'assets', params: cleanParams };
    case 'reserva':
      return { tab: 'mas', subView: 'reservations', params: cleanParams };

    case 'mesas_abiertas': {
      const activeUser = userContext || getStoredUser();
      const fecha = cleanParams.fecha;
      // Solo se acepta `fecha`; cualquier otro parámetro se descarta.
      const params = typeof fecha === 'string' ? { fecha } : {};
      if (can(activeUser, ABILITIES.CASH_REVIEW) && typeof fecha === 'string') {
        return { tab: 'mas', subView: 'cashclose', params };
      }
      return { tab: 'mas', subView: 'open_tables', params };
    }

    case 'ajustes_runfood': {
      const fecha = cleanParams.fecha;
      // Solo se acepta `fecha`; cualquier otro parámetro se descarta.
      return { tab: 'mas', subView: 'ajustes_runfood', params: typeof fecha === 'string' ? { fecha } : {} };
    }

    case 'diferencias_runfood': {
      const fecha = cleanParams.fecha;
      return { tab: 'mas', subView: 'diferencias_runfood', params: typeof fecha === 'string' ? { fecha } : {} };
    }

    case 'ingresos': {
      // Solo se aceptan `id` y `fecha`; cualquier otro parámetro se descarta.
      const params = {};
      if (typeof cleanParams.id === 'number') params.id = cleanParams.id;
      if (typeof cleanParams.fecha === 'string') params.fecha = cleanParams.fecha;
      return { tab: 'mas', subView: 'ingresos', params };
    }

    case 'carnes_cocina': {
      const fecha = isValidIsoDate(cleanParams.fecha) ? cleanParams.fecha : todayDateString();
      return { tab: 'carnes', params: { fecha } };
    }

    case 'pedido':
    case 'pedidos':
      return { tab: 'mas', subView: 'pedidos', params: cleanParams };

    case 'cierre_caja': {
      const activeUser = userContext || getStoredUser();
      const isHeadOnly = can(activeUser, ABILITIES.CASH_REGISTER) && !can(activeUser, ABILITIES.CASH_REVIEW);
      const subView = isHeadOnly ? 'cash_declaration' : 'cashclose';
      return { tab: 'mas', subView, params: cleanParams };
    }

    case 'chat':
      return { tab: 'ualdo', params: cleanParams };

    default:
      return null;
  }
};

/**
 * Resuelve el destino de navegación interna para la PWA a partir de una acción
 * de aviso. Devuelve null si la pantalla no está en la lista blanca.
 * Brief 73p: si el usuario no puede abrir "Más", 'cierre_caja' abre 'caja' para
 * el jefe de salón y todo lo demás abre el chat de Ualdo. Si el destino es
 * 'carnes' sin permiso, también abre el chat.
 *
 * @param {Object} action { screen, params }
 * @param {Object} explicitParams
 * @param {Object|null} userContext
 * @returns {{ tab: string, subView?: string, params?: Object } | null}
 */
export const resolveNotificationRoute = (action, explicitParams = {}, userContext = null) => {
  const route = resolveScreenRoute(action, explicitParams, userContext);
  if (!route) {
    return null;
  }

  const activeUser = userContext || getStoredUser();

  if (route.tab === 'carnes' && !canOpenMeatTab(activeUser)) {
    return { tab: 'ualdo', params: {} };
  }

  if (route.tab !== 'mas') {
    return route;
  }

  if (canOpenMoreMenu(activeUser)) {
    return route;
  }

  const screen = typeof action === 'string'
    ? action.trim().toLowerCase()
    : (typeof action?.screen === 'string' ? action.screen.trim().toLowerCase() : '');

  if (screen === 'cierre_caja' && canOpenCashTab(activeUser)) {
    return { tab: 'caja', params: route.params || {} };
  }

  return { tab: 'ualdo', params: {} };
};
