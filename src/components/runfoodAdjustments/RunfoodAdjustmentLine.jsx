import React from 'react';
import { ClipboardCopy } from 'lucide-react';
import { formatQuantity } from '../../services/quantityFormat';
import { resultView } from './runfoodAdjustmentStatus';

const RESULT_TONES = {
  success: { background: 'var(--success-soft)', color: 'var(--success)', border: 'var(--border-success)' },
  warning: { background: 'var(--warning-soft)', color: 'var(--warning)', border: 'var(--border-warning)' },
  error: { background: 'var(--error-soft)', color: 'var(--error)', border: 'var(--border-error)' },
};

function adjustmentAmount(line) {
  if (line?.ajuste === null || line?.ajuste === undefined || line?.ajuste === '') return 'Sin dato';
  const value = Math.abs(Number(line.ajuste));
  return Number.isFinite(value) ? formatQuantity(value) : 'Sin dato';
}

function senseLabel(line) {
  if (line?.sentido === 'subir') return 'Subir';
  if (line?.sentido === 'bajar') return 'Bajar';
  return 'Ajustar';
}

/** Una línea de la hoja: RunFood dice, debe quedar, ajuste y resultado. */
export default function RunfoodAdjustmentLine({ line, onCopy }) {
  const result = resultView(line?.resultado);
  const tone = result ? RESULT_TONES[result.tone] : null;
  const title = line?.descripcion || line?.nombre || 'Artículo sin descripción';
  const code = line?.codigo ? `${line.codigo} · ` : '';
  const unit = line?.unidad ? ` ${line.unidad}` : '';

  return (
    <div
      style={{
        padding: '10px 12px',
        borderRadius: '10px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-glass)',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'baseline', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
          {code}
          {title}
        </span>
        {tone && (
          <span
            style={{
              padding: '2px 8px',
              borderRadius: '9999px',
              fontSize: '11px',
              fontWeight: 600,
              background: tone.background,
              color: tone.color,
              border: `1px solid ${tone.border}`,
            }}
          >
            {result.label}
          </span>
        )}
      </div>

      <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <span>RunFood dice: {formatQuantity(line?.runfood)}{unit}</span>
        <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>
          Debe quedar: {formatQuantity(line?.debe_quedar)}{unit}
        </span>
        <span>
          {senseLabel(line)} {adjustmentAmount(line)}
        </span>
      </div>

      {line?.nombre && line.nombre !== line.descripcion && (
        <span style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>Insumo en Ualdo: {line.nombre}</span>
      )}

      {line?.resultado === 'distinto' && line.runfood_despues !== null && (
        <span style={{ fontSize: '11px', color: 'var(--error)' }}>
          RunFood dice ahora: {formatQuantity(line.runfood_despues)}{unit}
        </span>
      )}

      {onCopy && (
        <button
          type="button"
          onClick={() => onCopy(line)}
          aria-label={`Copiar lo que debe quedar de ${title}`}
          style={{
            alignSelf: 'flex-start',
            padding: '4px 10px',
            borderRadius: '9999px',
            border: '1px solid var(--border-glass)',
            background: 'var(--chip-bg)',
            color: 'var(--accent)',
            fontSize: '11px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            cursor: 'pointer',
          }}
        >
          <ClipboardCopy size={12} aria-hidden="true" />
          <span>Copiar "Debe quedar"</span>
        </button>
      )}
    </div>
  );
}
