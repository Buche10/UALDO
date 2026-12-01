import React from 'react';
import { areaText, annotatorText, origenLabel, quantityText } from './ingresoText';
import { ERROR_ALERT, MUTED } from './ingresoStyles';

/**
 * Una fila de ingreso (Brief 63p): insumo, cantidad, área, origen, proveedor,
 * nota, quién lo anotó y cuándo. Los botones los pone la pestaña.
 */
export default function IngresoRow({ ingreso, selectable = false, selected = false, onToggle, failure, actions, status, onClick }) {
  const name = ingreso?.insumo?.nombre || 'Sin insumo';
  const details = [areaText(ingreso?.area), origenLabel(ingreso?.origen), ingreso?.proveedor].filter(Boolean).join(' · ');

  return (
    <div
      role="listitem"
      style={{
        padding: '12px 14px',
        borderRadius: '12px',
        background: 'var(--chip-bg)',
        border: '1px solid var(--border-glass)',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        {selectable && (
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggle}
            aria-label={`Seleccionar ${name}`}
            style={{ width: '18px', height: '18px', accentColor: 'var(--primary)', flexShrink: 0 }}
          />
        )}
        <div style={{ flex: 1, minWidth: '160px' }}>
          <p style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: 'var(--text-main)' }}>{name}</p>
          <p style={{ ...MUTED, margin: 0 }}>{quantityText(ingreso)}</p>
        </div>
        {status}
        {actions && <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>{actions}</div>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        {details && <p style={MUTED}>{details}</p>}
        {ingreso?.nota && <p style={MUTED}>{`Nota: ${ingreso.nota}`}</p>}
        {ingreso?.anotado_por && <p style={MUTED}>{`Anotado por ${annotatorText(ingreso)}`}</p>}
      </div>
      {onClick && (
        <button
          type="button"
          onClick={onClick}
          style={{ ...MUTED, background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left', color: 'var(--accent)', fontWeight: 600 }}
        >
          Ver detalle
        </button>
      )}
      {failure && (
        <div role="alert" style={ERROR_ALERT}>{failure}</div>
      )}
    </div>
  );
}
