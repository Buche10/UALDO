import { can, ABILITIES, userArea } from '../../services/permissions';
import { DEFAULT_LOCATION, INVENTORY_LOCATIONS } from '../../services/inventoryLocations';

/**
 * Reglas de la pantalla de anotar (Brief 63p), iguales a las del motor:
 * quien aprueba anota en cualquier área; el resto, en la suya o donde cuenta.
 */

const COUNT_ABILITY_BY_LOCATION = Object.freeze({
  warehouse: ABILITIES.INVENTORY_COUNT_WAREHOUSE,
  kitchen: ABILITIES.INVENTORY_COUNT_KITCHEN,
  lounge: ABILITIES.INVENTORY_COUNT_LOUNGE,
});

/**
 * Áreas donde el usuario puede anotar ingresos.
 * @param {object|null} user
 * @returns {string[]}
 */
export function annotatableAreas(user) {
  const all = INVENTORY_LOCATIONS.map((loc) => loc.value);
  if (can(user, ABILITIES.INVENTORY_INGRESOS_APPROVE)) return all;
  const area = userArea(user);
  const allowed = all.filter((location) => {
    if (location === area) return true;
    if (area === null && (location === 'warehouse' || location === DEFAULT_LOCATION)) return true;
    return can(user, COUNT_ABILITY_BY_LOCATION[location]);
  });
  return allowed.length > 0 ? allowed : all;
}

/** Área que ya viene elegida: la única permitida, o la de por defecto. */
export function initialArea(areas) {
  if (areas.length === 1) return areas[0];
  return areas.includes(DEFAULT_LOCATION) ? DEFAULT_LOCATION : areas[0];
}

export const ORIGEN_OPTIONS = Object.freeze([
  { value: 'compra', label: 'Compra' },
  { value: 'traslado', label: 'Traslado desde bodega' },
  { value: 'otro', label: 'Otro' },
]);

/**
 * Orígenes que aplica. El traslado nunca llega a bodega y, con cocina solo
 * carne, la carne sale de bodega desde la pestaña Carnes.
 */
export function origenOptions(location, kitchenMeatOnly) {
  const hideTransfer = location === 'warehouse' || (kitchenMeatOnly === true && location === 'kitchen');
  return ORIGEN_OPTIONS.filter((option) => !(hideTransfer && option.value === 'traslado'));
}

/**
 * Insumos que se ofrecen para un área. Con cocina solo carne, en cocina no se
 * ofrecen cortes (los que piden lote).
 */
export function offeredItems(items, location, kitchenMeatOnly) {
  const list = Array.isArray(items) ? items : [];
  if (kitchenMeatOnly !== true || location !== 'kitchen') return list;
  return list.filter((item) => !item.requires_lot);
}
