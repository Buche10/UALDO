/**
 * Textos y etiquetas de la hoja de ajustes de RunFood (Brief 48p, vuelta 2).
 * Solo formatea lo que manda el motor; las horas van en hora del negocio.
 */

export const AREA_NAMES = {
  kitchen: 'Cocina',
  lounge: 'Salón',
  warehouse: 'Bodega',
};

/** Estados guardados de la hoja: la marcó o no la dueña. */
export const SAVED_ESTADOS = new Set(['abierta', 'pasada', 'verificada']);

const MOMENT_FORMAT = new Intl.DateTimeFormat('es-EC', {
  timeZone: 'America/Guayaquil',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const TIME_FORMAT = new Intl.DateTimeFormat('es-EC', {
  timeZone: 'America/Guayaquil',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function toDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "24/11, 23:05" en la hora del negocio. */
export function formatMoment(value) {
  const date = toDate(value);
  return date ? MOMENT_FORMAT.format(date) : '';
}

/** "23:05" en la hora del negocio. */
export function formatReadingTime(value) {
  const date = toDate(value);
  return date ? TIME_FORMAT.format(date) : '';
}

/** "Cocina y Salón" a partir de los códigos del motor. */
export function pendingAreasText(areas) {
  const names = (Array.isArray(areas) ? areas : [])
    .map((area) => AREA_NAMES[area] || (typeof area === 'string' ? area : ''))
    .filter(Boolean);

  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** Etiqueta del estado de la hoja, con su explicación y su aviso. */
export function sheetStatusView(sheet) {
  const estado = sheet?.estado;
  const moment = formatMoment(sheet?.momento_cierre);
  const reading = formatReadingTime(sheet?.foto_last_seen_at);

  switch (estado) {
    case 'lista':
      return {
        label: 'Lista',
        description: moment ? `Números del momento del cierre: ${moment}.` : 'Números del momento del cierre.',
        warning: '',
        tone: 'success',
      };
    case 'provisional': {
      const areas = pendingAreasText(sheet?.areas_pendientes);
      return {
        label: 'Provisional',
        description: areas ? `Falta validar ${areas}.` : (sheet?.motivo || 'Faltan cierres por validar.'),
        warning: 'Números en vivo: no los pases todavía.',
        tone: 'warning',
      };
    }
    case 'desactualizada':
      return {
        label: 'Desactualizada',
        description: sheet?.motivo || 'La última lectura de RunFood está vieja.',
        warning: reading ? `Última lectura de RunFood: ${reading}.` : '',
        tone: 'warning',
      };
    case 'sin_foto_del_cierre':
      return {
        label: 'Sin lectura del cierre',
        description: sheet?.motivo || 'No hay una lectura de RunFood del momento del cierre.',
        warning: '',
        tone: 'warning',
      };
    case 'sin_foto':
      return {
        label: 'Sin datos de RunFood',
        description: sheet?.motivo || 'El agente todavía no envió las existencias de RunFood.',
        warning: '',
        tone: 'muted',
      };
    case 'abierta':
      return {
        label: 'Guardada',
        description: moment
          ? `Hoja guardada con los números del cierre: ${moment}.`
          : 'Hoja guardada. Ya puedes pasarla a RunFood.',
        warning: '',
        tone: 'primary',
      };
    case 'pasada':
      return {
        label: 'Pasada a RunFood',
        description: 'Ualdo comprobará con las próximas lecturas si los ajustes quedaron igual.',
        warning: '',
        tone: 'primary',
      };
    case 'verificada':
      return {
        label: 'Verificada',
        description: 'RunFood quedó igual a lo contado.',
        warning: '',
        tone: 'success',
      };
    default:
      return {
        label: 'Sin datos de RunFood',
        description: 'No se pudo leer el estado de la hoja.',
        warning: '',
        tone: 'muted',
      };
  }
}

/** Resumen de la verificación: cuántas no se pasaron y cuántas quedaron distintas. */
export function verificationText(verificacion) {
  if (!verificacion) return '';

  if (verificacion.verificada === true) {
    return 'Todas las líneas quedaron igual.';
  }

  const sinCambio = Number(verificacion.sin_cambio) || 0;
  const distinto = Number(verificacion.distinto) || 0;
  const parts = [];

  if (sinCambio > 0) {
    parts.push(`${sinCambio} ${sinCambio === 1 ? 'no se pasó' : 'no se pasaron'}`);
  }
  if (distinto > 0) {
    parts.push(`${distinto} ${distinto === 1 ? 'quedó distinto' : 'quedaron distintos'}`);
  }

  return parts.length > 0 ? `${parts.join(' y ')}.` : '';
}

const RESULT_LABELS = {
  igual: 'Quedó igual',
  sin_cambio: 'No se pasó',
  distinto: 'Quedó distinto',
};

const RESULT_TONES = {
  igual: 'success',
  sin_cambio: 'warning',
  distinto: 'error',
};

/** Etiqueta y tono del resultado de una línea ya pasada a RunFood. */
export function resultView(resultado) {
  const label = RESULT_LABELS[resultado];
  if (!label) return null;
  return { label, tone: RESULT_TONES[resultado] };
}
