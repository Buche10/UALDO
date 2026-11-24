import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { sheetStatusView, verificationText } from './runfoodAdjustmentStatus';

const TONES = {
  success: { background: 'var(--success-soft)', color: 'var(--success)', border: 'var(--border-success)' },
  warning: { background: 'var(--warning-soft)', color: 'var(--warning)', border: 'var(--border-warning)' },
  primary: { background: 'var(--primary-soft)', color: 'var(--accent)', border: 'var(--border-glow)' },
  muted: { background: 'var(--surface-soft)', color: 'var(--text-muted)', border: 'var(--border-glass)' },
};

/** Estado de la hoja, su explicación y la verificación de una hoja pasada. */
export default function RunfoodSheetStatus({ sheet }) {
  const view = sheetStatusView(sheet);
  const tone = TONES[view.tone] || TONES.muted;
  const verification = verificationText(sheet?.verificacion);

  return (
    <section
      style={{
        padding: '12px 14px',
        borderRadius: '12px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-glass)',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <span
          style={{
            padding: '3px 10px',
            borderRadius: '9999px',
            fontSize: '11px',
            fontWeight: 700,
            background: tone.background,
            color: tone.color,
            border: `1px solid ${tone.border}`,
          }}
        >
          {view.label}
        </span>
        <span style={{ fontSize: '12px', color: 'var(--text-main)' }}>{view.description}</span>
      </div>

      {view.warning && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 10px',
            borderRadius: '10px',
            background: 'var(--warning-soft)',
            border: '1px solid var(--border-warning)',
            color: 'var(--warning)',
            fontSize: '12px',
          }}
        >
          <AlertTriangle size={14} aria-hidden="true" />
          <span>{view.warning}</span>
        </div>
      )}

      {verification && (
        <p style={{ margin: 0, fontSize: '12px', color: sheet?.verificacion?.verificada ? 'var(--success)' : 'var(--text-muted)' }}>
          {verification}
        </p>
      )}
    </section>
  );
}
