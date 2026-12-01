import React from 'react';
import { Check } from 'lucide-react';
import { countText } from './ingresoText';
import { PILL_PRIMARY, PILL_SOFT, disabledStyle } from './ingresoStyles';

/** Barra de "Aceptar seleccionados" (Brief 63p). */
export default function SelectionBar({ count, busy = false, onAccept, onClear }) {
  if (count === 0) return null;
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '8px',
        flexWrap: 'wrap',
        padding: '8px 12px',
        borderRadius: '9999px',
        background: 'var(--chip-bg)',
        border: '1px solid var(--border-glass)',
      }}
    >
      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>
        {countText(count, 'ingreso seleccionado', 'ingresos seleccionados')}
      </span>
      <div style={{ display: 'flex', gap: '6px' }}>
        <button type="button" onClick={onClear} style={PILL_SOFT}>Limpiar</button>
        <button
          type="button"
          onClick={onAccept}
          disabled={busy}
          style={{ ...PILL_PRIMARY, ...disabledStyle(busy) }}
        >
          <Check size={14} aria-hidden="true" />
          <span>Aceptar seleccionados</span>
        </button>
      </div>
    </div>
  );
}
