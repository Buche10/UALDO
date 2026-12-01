import { formatQuantity } from '../../services/quantityFormat';
import { locationLabel } from '../../services/inventoryLocations';

/**
 * Textos en español de los ingresos (Brief 63p). Solo traducen lo que
 * llega del motor; si falta un dato, lo dicen en vez de inventarlo.
 */

export const INGRESO_STATUS_LABELS = Object.freeze({
  pendiente: 'Pendiente',
  aceptado: 'Aceptado',
  rechazado: 'Rechazado',
  anulado: 'Anulado',
});

export const INGRESO_ORIGEN_LABELS = Object.freeze({
  compra: 'Compra',
  traslado: 'Traslado desde bodega',
  otro: 'Otro',
});

const RUNFOOD_TEXTS = Object.freeze({
  pendiente: 'Se pasará a RunFood',
  sin_mapeo: 'Sin artículo en RunFood: revisa el mapeo',
});

export function statusLabel(status) {
  return INGRESO_STATUS_LABELS[status] || 'Sin estado';
}

export function origenLabel(origen) {
  return INGRESO_ORIGEN_LABELS[origen] || null;
}

/** "2,5 kg" con la unidad del insumo. */
export function quantityText(ingreso) {
  const unit = ingreso?.insumo?.unidad || '';
  return `${formatQuantity(ingreso?.quantity)}${unit ? ` ${unit}` : ''}`.trim();
}

export function areaText(location) {
  return locationLabel(location);
}

/** "Ana" o "Ana · Jefe de cocina"; sin nombre dice "Sin datos". */
export function personText(person) {
  if (!person?.nombre) return 'Sin datos';
  return person.cargo ? `${person.nombre} · ${person.cargo}` : person.nombre;
}

/** "Ana · Jefe de cocina · 01/12/2026 10:30" */
export function annotatorText(ingreso) {
  const moment = `${formatShortDate(ingreso?.anotado_el)} ${ingreso?.anotado_a || ''}`.trim();
  return `${personText(ingreso?.anotado_por)}${moment ? ` · ${moment}` : ''}`;
}

/** "2026-12-01" a "01/12/2026"; si no es fecha válida devuelve el texto tal cual. */
export function formatShortDate(isoDate) {
  const text = String(isoDate || '');
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : text;
}

/** Estado en RunFood. null cuando no aplica o el motor manda un valor desconocido. */
export function runfoodText(ingreso) {
  if (!ingreso || ingreso.status === 'rechazado' || ingreso.status === 'anulado') return null;
  if (ingreso.origen === 'traslado') return 'Traslado interno: no va a RunFood';
  return RUNFOOD_TEXTS[ingreso.runfood] || null;
}

function correctionText(datos) {
  const before = datos?.before?.quantity;
  const after = datos?.after?.quantity;
  if (!before || !after || String(before) === String(after)) return '';
  return ` (de ${formatQuantity(before)} a ${formatQuantity(after)})`;
}

/** Texto de un evento: "Anotado", "Corregido (de 3 a 5)", "Aceptado por Ana a las 14:05". */
export function eventText(event) {
  const name = event?.quien?.nombre;
  switch (event?.evento) {
    case 'creado':
      return 'Anotado';
    case 'corregido':
      return `Corregido${correctionText(event.datos)}`;
    case 'aceptado':
      return `Aceptado por ${name || 'la dueña'} a las ${event.hora || ''}`.trim();
    case 'rechazado':
      return `Rechazado: ${event.datos?.reason || 'sin motivo'}`;
    case 'anulado':
      return name ? `Anulado por ${name}` : 'Anulado';
    default:
      return null;
  }
}

/** Cuándo pasó un evento: "01/12/2026 14:05". */
export function eventMoment(event) {
  return `${formatShortDate(event?.fecha)} ${event?.hora || ''}`.trim();
}

export function countText(count, singular, plural) {
  return Number(count) === 1 ? `1 ${singular}` : `${Number(count) || 0} ${plural}`;
}
