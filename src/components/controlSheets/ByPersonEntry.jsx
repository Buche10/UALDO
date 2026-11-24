import React from 'react';
import { Clock } from 'lucide-react';
import { formatQuantity } from '../../services/quantityFormat';
import { channelLabel, stageLabel } from './controlSheetStatus';

/** Entrada de la pestaña "Por persona": producto, cantidad y cuándo se anotó. */
export default function ByPersonEntry({ entry }) {
  const meta = [entry.business_date, entry.hora, channelLabel(entry.channel), stageLabel(entry.stage)]
    .filter(Boolean)
    .join(' · ');
  const unit = entry.unit ? ` ${entry.unit}` : '';

  return (
    <div
      style={{
        padding: '10px 12px',
        borderRadius: '10px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-glass)',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'baseline' }}>
        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>{entry.item || 'Producto'}</span>
        <span style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>{entry.planilla_nombre || entry.planilla || ''}</span>
      </div>
      <div style={{ fontSize: '12px', color: 'var(--text-main)' }}>
        Anotó: {formatQuantity(entry.quantity)}{unit}
        {entry.previous_quantity !== null ? ` · Antes: ${formatQuantity(entry.previous_quantity)}${unit}` : ''}
      </div>
      {meta && (
        <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Clock size={12} aria-hidden="true" />
          <span>{meta}</span>
        </div>
      )}
    </div>
  );
}
