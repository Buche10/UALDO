import React from 'react';
import { ChevronRight } from 'lucide-react';
import { formatQuantity } from '../../services/quantityFormat';
import { ITEM_STATE_LABELS } from './controlSheetStatus';

/**
 * Fila de un producto en la planilla del día (Brief 48p).
 * Al tocarla se abre su historial; sin cierre no hay historial.
 */

const STATE_TONES = {
  falto: { background: 'var(--warning-soft)', color: 'var(--warning)', border: 'var(--border-warning)' },
  no_pedido: { background: 'var(--surface-soft)', color: 'var(--text-muted)', border: 'var(--border-glass)' },
  desconocido: { background: 'var(--surface-soft)', color: 'var(--text-subtle)', border: 'var(--border-glass)' },
};

function withUnit(value, unit) {
  const formatted = formatQuantity(value);
  if (formatted === 'Sin dato') return formatted;
  return unit ? `${formatted} ${unit}` : formatted;
}

export default function ControlSheetItemRow({ item, onOpen }) {
  const clickable = Boolean(onOpen);
  const stateTone = STATE_TONES[item.estado];
  const corrections = item.correcciones > 0
    ? (item.correcciones === 1 ? 'Corregido 1 vez' : `Corregido ${item.correcciones} veces`)
    : null;

  const handleKeyDown = (event) => {
    if (!clickable) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <div
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? onOpen : undefined}
      onKeyDown={handleKeyDown}
      style={{
        padding: '10px 12px',
        borderRadius: '10px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-glass)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        cursor: clickable ? 'pointer' : 'default',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
          {item.name || 'Producto sin nombre'}
          {item.unit ? <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}> · {item.unit}</span> : null}
        </div>

        <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <span>Ingresó: {withUnit(item.ingreso, item.unit)}</span>
          <span>Anotado: {withUnit(item.anotado, item.unit)}</span>
          {item.sistema !== null && <span>Sistema: {withUnit(item.sistema, item.unit)}</span>}
          {item.diferencia !== null && <span>Diferencia: {withUnit(item.diferencia, item.unit)}</span>}
        </div>

        {(item.anotado_por || item.anotado_a) && (
          <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
            Anotó: {item.anotado_por || 'Sin dato'}{item.anotado_a ? ` · ${item.anotado_a}` : ''}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {stateTone && (
            <span
              style={{
                padding: '2px 8px',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: 600,
                background: stateTone.background,
                border: `1px solid ${stateTone.border}`,
                color: stateTone.color,
              }}
            >
              {ITEM_STATE_LABELS[item.estado]}
            </span>
          )}
          {corrections && (
            <span
              style={{
                padding: '2px 8px',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: 600,
                background: 'var(--primary-soft)',
                border: '1px solid var(--border-glow)',
                color: 'var(--accent)',
              }}
            >
              {corrections}
            </span>
          )}
          {item.sin_detalle_por_linea && (
            <span style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>Sin detalle por línea</span>
          )}
        </div>
      </div>

      {clickable && <ChevronRight size={16} color="var(--text-muted)" aria-hidden="true" />}
    </div>
  );
}
