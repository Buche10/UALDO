/**
 * Permisos y roles del sistema Ualdo (Brief 30 / 30p).
 * Unica fuente de verdad para autorizacion en la app.
 */

export const ABILITIES = Object.freeze({
  TEAM_MANAGE: 'team.manage',
  SETTINGS_MANAGE: 'settings.manage',
  SUPPLY_REQUEST: 'supply.request',
  SUPPLY_DECIDE: 'supply.decide',
  PURCHASES_MANAGE: 'purchases.manage',
  PURCHASES_RECEIVE: 'purchases.receive',
  INVENTORY_VIEW: 'inventory.view',
  INVENTORY_MOVE: 'inventory.move',
  INVENTORY_COUNT_WAREHOUSE: 'inventory.count.warehouse',
  INVENTORY_COUNT_KITCHEN: 'inventory.count.kitchen',
  INVENTORY_COUNT_LOUNGE: 'inventory.count.lounge',
  INVENTORY_VALIDATE_KITCHEN: 'inventory.validate.kitchen',
  INVENTORY_VALIDATE_LOUNGE: 'inventory.validate.lounge',
  INVENTORY_ADJUST: 'inventory.adjust',
  INVENTORY_COSTS: 'inventory.costs',
  WITHDRAWALS_DECLARE: 'withdrawals.declare',
  WITHDRAWALS_SUPERVISE: 'withdrawals.supervise',
  PRODUCTION_REGISTER: 'production.register',
  CASH_REGISTER: 'cash.register',
  CASH_REVIEW: 'cash.review',
  SALES_TOTALS: 'sales.totals',
  TABLES_VIEW: 'tables.view',
  OVERTIME_REGISTER_KITCHEN: 'overtime.register.kitchen',
  OVERTIME_REGISTER_LOUNGE: 'overtime.register.lounge',
  OVERTIME_REPORT: 'overtime.report',
  OVERTIME_APPROVE: 'overtime.approve',
  INCIDENTS_REPORT: 'incidents.report',
  INCIDENTS_MANAGE: 'incidents.manage',
  ASSETS_COUNT_KITCHEN: 'assets.count.kitchen',
  ASSETS_COUNT_LOUNGE: 'assets.count.lounge',
  ASSETS_VALIDATE_KITCHEN: 'assets.validate.kitchen',
  ASSETS_VALIDATE_LOUNGE: 'assets.validate.lounge',
  RESERVATIONS_VIEW: 'reservations.view',
  RESERVATIONS_MANAGE: 'reservations.manage',
  LOTS_MANAGE: 'lots.manage',
  AUDIT_VIEW: 'audit.view',
  INVENTORY_SHEETS_REVIEW: 'inventory.sheets.review',
  INVENTORY_SHEETS_MANAGE: 'inventory.sheets.manage',
  MEAT_KITCHEN_VIEW: 'meat.kitchen.view',
  MEAT_KITCHEN_WITHDRAW: 'meat.kitchen.withdraw',
  MEAT_SHEET_FILL: 'meat.sheet.fill',
  MEAT_KITCHEN_EXPECTED: 'meat.kitchen.expected',
  MEAT_INVENTORY_VIEW: 'meat.inventory.view',
  INVENTORY_INGRESOS_REGISTER: 'inventory.ingresos.register',
  INVENTORY_INGRESOS_APPROVE: 'inventory.ingresos.approve',
});

export const ROLES = Object.freeze({
  OWNER: 'owner',
  ADMIN: 'admin',
  KITCHEN_HEAD: 'kitchen_head',
  LOUNGE_HEAD: 'lounge_head',
  KITCHEN_STAFF: 'kitchen_staff',
  LOUNGE_STAFF: 'lounge_staff',
  STAFF: 'staff',
});

export const ROLE_LABELS = Object.freeze({
  owner: 'Dueño',
  admin: 'Administración',
  kitchen_head: 'Jefe de cocina',
  lounge_head: 'Jefe de salón',
  kitchen_staff: 'Cocina',
  lounge_staff: 'Salón',
  staff: 'Personal sin área',
});

export const AREA_LABELS = Object.freeze({
  kitchen: 'Cocina',
  lounge: 'Salón',
});

const FALLBACK_STAFF_ABILITIES = new Set([
  ABILITIES.SUPPLY_REQUEST,
  ABILITIES.INVENTORY_VIEW,
  ABILITIES.INVENTORY_MOVE,
  ABILITIES.WITHDRAWALS_DECLARE,
]);

/**
 * Determina si el usuario posee un permiso concreto.
 * Si capabilities.abilities existe como arreglo, se evalua contra el.
 * Respaldo motor viejo: dueño puede todo; personal solo 4 permisos basicos.
 *
 * @param {object|null} user
 * @param {string} ability
 * @returns {boolean}
 */
export function can(user, ability) {
  if (!user || !ability) return false;

  if (Array.isArray(user?.capabilities?.abilities)) {
    return user.capabilities.abilities.includes(ability);
  }

  const isOwner = Boolean(user?.capabilities?.is_owner || user?.role === 'owner');
  if (isOwner) {
    return true;
  }

  return FALLBACK_STAFF_ABILITIES.has(ability);
}

/**
 * Determina si el usuario posee al menos uno de los permisos dados.
 *
 * @param {object|null} user
 * @param {string[]} abilities
 * @returns {boolean}
 */
export function canAny(user, abilities = []) {
  if (!Array.isArray(abilities) || abilities.length === 0) return false;
  return abilities.some((ability) => can(user, ability));
}

const FRONTLINE_ROLES = new Set([ROLES.KITCHEN_STAFF, ROLES.LOUNGE_STAFF, ROLES.STAFF]);

/**
 * Determina si el usuario es personal de base (Brief 69p): cocina, salón o
 * personal sin área. En la PWA estos cargos trabajan solo con el chat de Ualdo.
 * Un dueño (capabilities.is_owner), un cargo desconocido o null dan false.
 * Es una función pura: no lee almacenamiento.
 *
 * @param {object|null} user
 * @returns {boolean}
 */
export function isFrontlineEmployee(user) {
  if (!user || user?.capabilities?.is_owner) return false;
  const role = user?.capabilities?.role || user?.role;
  return FRONTLINE_ROLES.has(role);
}

/**
 * Determina si el usuario puede abrir la pestaña "Más" de la PWA (Brief 73p).
 * Solo la ven la dueña (capabilities.is_owner) y la administración (owner o admin).
 * Función pura: no lee almacenamiento.
 *
 * @param {object|null} user
 * @returns {boolean}
 */
export function canOpenMoreMenu(user) {
  if (!user) return false;
  if (user?.capabilities?.is_owner) return true;
  const role = user?.capabilities?.role || user?.role;
  return role === ROLES.OWNER || role === ROLES.ADMIN;
}

/**
 * Determina si el usuario ve la pestaña propia "Caja" (Brief 73p).
 * Solo el jefe de salón con cash.register y sin cash.review.
 * Función pura: no lee almacenamiento.
 *
 * @param {object|null} user
 * @returns {boolean}
 */
export function canOpenCashTab(user) {
  if (!user) return false;
  const role = user?.capabilities?.role || user?.role;
  if (role !== ROLES.LOUNGE_HEAD) return false;
  return can(user, ABILITIES.CASH_REGISTER) && !can(user, ABILITIES.CASH_REVIEW);
}

/**
 * Determina si el usuario ve la pestaña "Carnes" (Brief 73p).
 * Se muestra con meat.sheet.fill, meat.kitchen.expected o meat.inventory.view.
 * Función pura: no lee almacenamiento.
 *
 * @param {object|null} user
 * @returns {boolean}
 */
export function canOpenMeatTab(user) {
  return canAny(user, [
    ABILITIES.MEAT_SHEET_FILL,
    ABILITIES.MEAT_KITCHEN_EXPECTED,
    ABILITIES.MEAT_INVENTORY_VIEW,
  ]);
}

/**
 * Determina si el usuario ve las pestañas Control e Historial de Carnes (Brief 73p).
 * Se muestran con meat.kitchen.expected o meat.inventory.view.
 * Función pura: no lee almacenamiento.
 *
 * @param {object|null} user
 * @returns {boolean}
 */
export function canSeeMeatControl(user) {
  return canAny(user, [
    ABILITIES.MEAT_KITCHEN_EXPECTED,
    ABILITIES.MEAT_INVENTORY_VIEW,
  ]);
}

/**
 * Devuelve la etiqueta en español del cargo del usuario.
 *
 * @param {object|null} user
 * @returns {string}
 */
export function roleLabel(user) {
  if (user?.capabilities?.role_label) {
    return user.capabilities.role_label;
  }
  const role = user?.capabilities?.role || user?.role;
  return ROLE_LABELS[role] || 'Personal';
}

/**
 * Devuelve el identificador de area del usuario ('kitchen', 'lounge' o null).
 *
 * @param {object|null} user
 * @returns {string|null}
 */
export function userArea(user) {
  if (user?.capabilities?.area !== undefined) {
    return user.capabilities.area;
  }
  const role = user?.capabilities?.role || user?.role;
  if (role === 'kitchen_head' || role === 'kitchen_staff') return 'kitchen';
  if (role === 'lounge_head' || role === 'lounge_staff') return 'lounge';
  return null;
}
