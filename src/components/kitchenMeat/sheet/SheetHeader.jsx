import React from 'react';
import { RefreshCw } from 'lucide-react';
import { stateLine } from './kitchenSheetHelpers';
import { mutedText, pillButton, secondaryButton, disabledButton } from '../kitchenMeatStyles';

const DAY_OPTIONS = [
  ['today', 'Hoy'],
  ['yesterday', 'Ayer'],
];

/** Qué día está abierto: hoy o ayer, que es lo que acepta el motor. */
const dayKey = (date, yesterday) => (date === yesterday ? 'yesterday' : 'today');

/**
 * Encabezado de la planilla: título, Hoy/Ayer, recargar y el estado de cada
 * ubicación (Brief 71p, sección 3.1).
 */
export default function SheetHeader({ sheet, date, today, yesterday, loading, onDayChange, onRefresh }) {
  const active = dayKey(date, yesterday);

  return (
    <header style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <h2 className="section-title" style={{ margin: 0, fontSize: '18px', color: 'var(--accent)' }}>
        Planilla de carnes
      </h2>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <div role="group" aria-label="Día de la planilla" style={{ display: 'flex', gap: '8px', flex: 1, minWidth: 0 }}>
          {DAY_OPTIONS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={active === key}
              onClick={() => onDayChange(key)}
              style={{ ...(active === key ? pillButton : secondaryButton), flex: 1, minWidth: 88 }}
            >
              {label}
              {key === 'today' ? ` ${shortDate(today)}` : ` ${shortDate(yesterday)}`}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Recargar la planilla"
          style={{ ...secondaryButton, ...(loading ? disabledButton : {}) }}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Recargar
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <p style={mutedText}>{stateLine('Cocina', sheet?.cocina)}</p>
        <p style={mutedText}>{stateLine('Bodega', sheet?.bodega)}</p>
      </div>
    </header>
  );
}

/** DD/MM para leer la pastilla sin un número de cuatro cifras. */
function shortDate(isoDate) {
  if (typeof isoDate !== 'string' || isoDate.length !== 10) return '';
  const [, month, day] = isoDate.split('-');
  return `${day}/${month}`;
}
