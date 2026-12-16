import React from 'react';
import { Pencil } from 'lucide-react';
import { formatUsd } from '../../../services/money';

/**
 * Resumen de lo ya declarado mientras RunFood aún no cierra la caja (Brief 75p).
 */
export default function WaitingRunfoodCard({ declaration, onEdit }) {
  const medios = Array.isArray(declaration?.medios) ? declaration.medios : [];
  const propinas = declaration?.propinas;

  return (
    <div className="glass-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
          Ya enviaste tu conteo. Ualdo lo compara cuando llegue el cierre de RunFood.
        </p>
        <button
          type="button"
          onClick={onEdit}
          className="btn-secondary"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 14px',
            borderRadius: '9999px',
            fontSize: '12px',
            fontWeight: 600,
            border: '1px solid var(--border-glass)',
            background: 'var(--chip-bg)',
            color: 'var(--accent)',
            cursor: 'pointer',
          }}
        >
          <Pencil size={13} aria-hidden="true" />
          <span>Corregir conteo</span>
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
        {medios.map((grupo) => (
          <div
            key={grupo.medio}
            style={{
              padding: '8px 10px',
              borderRadius: '10px',
              background: 'var(--surface-soft)',
              border: '1px solid var(--border-glass)',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px',
            }}
          >
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
              {grupo.etiqueta || grupo.medio}
            </span>
            <strong style={{ fontSize: '13px', color: 'var(--text-main)' }}>
              {grupo.declarado !== null && grupo.declarado !== undefined ? formatUsd(grupo.declarado) : '-'}
            </strong>
          </div>
        ))}
        {propinas !== null && propinas !== undefined && (
          <div
            style={{
              padding: '8px 10px',
              borderRadius: '10px',
              background: 'var(--surface-soft)',
              border: '1px solid var(--border-glass)',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px',
            }}
          >
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Propinas</span>
            <strong style={{ fontSize: '13px', color: 'var(--text-main)' }}>{formatUsd(propinas)}</strong>
          </div>
        )}
      </div>
    </div>
  );
}
