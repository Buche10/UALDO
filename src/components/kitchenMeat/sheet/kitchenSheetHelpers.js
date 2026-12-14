import { formatQuantity } from '../kitchenMeatHelpers';
import { SHEET_COUNT_MAX_LINES, SHEET_MAX_QUANTITY } from '../../../services/kitchenMeatSheetClient';

/**
 * Reglas puras de la planilla del día (Brief 71p): agrupar cortes, validar lo que
 * se escribe, armar las tandas de guardado y redactar las líneas de estado.
 *
 * Ninguna función calcula una cifra de Ualdo: solo ordena y formatea lo que la
 * cocina anotó.
 */

const DECIMAL_REGEX = /^\d{1,7}(\.\d{1,3})?$/;
const INTEGER_REGEX = /^\d{1,7}$/;
const WEIGHT_REGEX = /kg|kilo/i;

/** Aviso de la vista: salir de la planilla descarta lo escrito. */
export const LEAVE_TAB_MESSAGE = 'Tienes existencia sin guardar. Si sales de la planilla se descarta lo que escribiste. ¿Salir igual?';

/** Aviso al cambiar de día: la planilla es de un solo día. */
export const LEAVE_DAY_MESSAGE = 'Tienes existencia sin guardar. Si cambias de día se descarta lo que escribiste. ¿Cambiar igual?';

const STATE_LINES = {
  abierta: (label) => `${label}: abierta`,
  enviada: (label) => `${label}: enviada`,
  validada: (label) => `${label}: validada`,
};

/** true si el corte se mide en kilos: admite 3 decimales. */
export function isWeightCut(cut) {
  return WEIGHT_REGEX.test(String(cut?.unidad ?? ''));
}

/** "Porciones" o "kg", según la unidad del corte. */
export function portionWord(cut) {
  return isWeightCut(cut) ? 'kg' : 'porciones';
}

/** true si el campo de existencia de este corte solo acepta enteros. */
export function integerOnlyCut(cut) {
  return !isWeightCut(cut);
}

/**
 * Valida la existencia escrita antes de enviarla.
 * @returns {string|null}  El mensaje de error, o null si el valor sirve.
 */
export function validateExistence(value, cut) {
  const raw = String(value ?? '').trim().replace(',', '.');
  if (raw === '') return null;

  const pattern = integerOnlyCut(cut) ? INTEGER_REGEX : DECIMAL_REGEX;
  if (!pattern.test(raw)) {
    return integerOnlyCut(cut) ? 'Anota un número entero.' : 'Anota un número de hasta 3 decimales.';
  }
  if (Number(raw) > SHEET_MAX_QUANTITY) return `El tope es ${SHEET_MAX_QUANTITY}.`;
  return null;
}

/** Cantidad contada tal como la devolvió el motor, en texto. */
export function engineQuantity(cut, location) {
  return formatQuantity(location === 'kitchen' ? cut?.existencia?.cocina : cut?.existencia?.bodega);
}

/**
 * Líneas que cambiaron respecto de lo que tiene el motor.
 * Un campo vacío no es una línea: se deja el corte sin anotar.
 */
export function changedLines(cortes, drafts, location) {
  return (cortes ?? [])
    .filter((cut) => {
      const entry = drafts?.[location]?.[cut.inventory_item_id];
      if (entry === undefined || entry === null) return false;
      const trimmed = String(entry).trim();
      return trimmed !== '' && trimmed !== engineQuantity(cut, location);
    })
    .map((cut) => ({
      inventory_item_id: cut.inventory_item_id,
      counted_quantity: String(drafts[location][cut.inventory_item_id]).trim(),
    }));
}

/**
 * Errores de lo escrito en una ubicación, por clave `ubicación:corte`.
 * Vacío si todo lo que se va a enviar sirve.
 */
export function existenceErrors(cortes, drafts, location) {
  return Object.fromEntries(
    (cortes ?? [])
      .map((cut) => [cut, drafts?.[location]?.[cut.inventory_item_id]])
      .filter(([, entry]) => entry !== undefined && entry !== null)
      .map(([cut, entry]) => [`${location}:${cut.inventory_item_id}`, validateExistence(entry, cut)])
      .filter(([, message]) => message !== null),
  );
}

/** true si hay algo escrito distinto a lo del motor. */
export function hasPendingChanges(cortes, drafts, location) {
  return (location ? [location] : ['kitchen', 'warehouse'])
    .some((place) => changedLines(cortes, drafts, place).length > 0);
}

/** Cortes en tandas de hasta 30 líneas, como pide el motor. */
export function lineBatches(lines, size = SHEET_COUNT_MAX_LINES) {
  const batches = [];
  for (let start = 0; start < lines.length; start += size) {
    batches.push(lines.slice(start, start + size));
  }
  return batches;
}

/** Grupos de la planilla, en el orden en que aparecen, con los cortes por `orden`. */
export function groupSheetCuts(cortes) {
  const groups = [];
  const index = new Map();

  (cortes ?? []).forEach((cut) => {
    const name = cut?.grupo ?? 'OTROS';
    if (!index.has(name)) {
      index.set(name, groups.length);
      groups.push({ grupo: name, cortes: [] });
    }
    groups[index.get(name)].cortes.push(cut);
  });

  return groups.map((group) => ({
    ...group,
    cortes: [...group.cortes].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)),
  }));
}

/** Gramos por porción de lo que escribe la cocina: no es un dato del motor. */
export function gramsPerPortion({ portions, weightKg }) {
  const count = Number(String(portions ?? '').replace(',', '.'));
  const weight = Number(String(weightKg ?? '').replace(',', '.'));
  if (!Number.isFinite(count) || count <= 0 || !Number.isFinite(weight) || weight <= 0) return null;
  const grams = Math.round((weight * 1000) / count);
  return grams > 0 ? grams : null;
}

/** "Sale a unos 295 g por porción", solo en un corte medido en pedazos. */
export function gramsHint(cut, { portions, weightKg }) {
  if (!integerOnlyCut(cut)) return null;
  const grams = gramsPerPortion({ portions, weightKg });
  return grams === null ? null : `Sale a unos ${grams} g por porción`;
}

/** Línea de estado de una ubicación, con quien terminó y la hora. */
export function stateLine(label, place) {
  const estado = place?.estado ?? 'abierta';
  if (estado !== 'terminada') {
    return (STATE_LINES[estado] ?? STATE_LINES.abierta)(label);
  }

  const who = place.terminada_por ? ` por ${place.terminada_por}` : '';
  const when = place.terminada_a_las ? ` a las ${place.terminada_a_las}` : '';
  return `${label}: terminada${who}${when}, esperando las ventas de RunFood`;
}

/** "Llegada registrada: 190 Bife." */
export function arrivalNotice({ portions, cut }) {
  const name = cut?.nombre ?? 'Corte';
  const quantity = formatQuantity(portions);
  return `Llegada registrada: ${quantity === '' ? name : `${quantity} ${name}`}.`;
}

/** Texto de una llegada: porciones, peso, merma y g por porción. */
export function arrivalDetails(arrival, cut) {
  const parts = [];
  const portions = formatQuantity(arrival.portions);
  if (portions !== '') parts.push(`${portions} ${portionWord(cut)}`);

  const weight = formatQuantity(arrival.weight_kg);
  if (weight !== '') parts.push(`${weight} kg`);

  const waste = formatQuantity(arrival.waste_kg);
  if (waste !== '') parts.push(`merma ${waste} kg`);

  if (arrival.gramos_por_porcion) parts.push(`${arrival.gramos_por_porcion} g por porción`);
  return parts;
}
