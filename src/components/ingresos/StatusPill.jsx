import React from 'react';
import { statusLabel } from './ingresoText';

const TONE_BY_STATUS = Object.freeze({
  pendiente: 'var(--accent)',
  aceptado: 'var(--success)',
  rechazado: 'var(--error)',
  anulado: 'var(--text-muted)',
});

/** Etiqueta del estado de un ingreso con el color de la marca. */
export default function StatusPill({ status }) {
  const tone = TONE_BY_STATUS[status] || 'var(--text-muted)';
  return (
    <span style={{ padding: '2px 10px', borderRadius: '9999px', background: 'var(--chip-bg)', border: `1px solid ${tone}`, color: tone, fontSize: '11px', fontWeight: 600 }}>
      {statusLabel(status)}
    </span>
  );
}
