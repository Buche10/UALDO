import React from 'react';
import { AlertTriangle, Clock } from 'lucide-react';
import {
  AREA_WITHOUT_CLOSE_NOTICE,
  closeStatusLabel,
  closeStatusTone,
} from './controlSheetStatus';

/**
 * Cabecera del cierre del área para la planilla elegida (Brief 48p).
 * Si el área no tiene cierre diario activado, avisa en vez de listar faltantes
 * (Brief 59_fix).
 */
export default function ControlSheetCloseHeader({ sheet, date }) {
  const close = sheet?.close || {};
  const tone = closeStatusTone(close.status);

  return (
    <div
      style={{
        padding: '14px',
        borderRadius: '14px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-glass)',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-main)' }}>
            {sheet?.sheet?.name || 'Planilla'}
          </h3>
          <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
            {sheet?.sheet?.location_label || sheet?.sheet?.location || ''} · {date}
          </p>
        </div>
        <span
          style={{
            padding: '4px 10px',
            borderRadius: '9999px',
            fontSize: '11px',
            fontWeight: 600,
            background: tone.background,
            border: `1px solid ${tone.border}`,
            color: tone.color,
          }}
        >
          {closeStatusLabel(close.status)}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '12px', color: 'var(--text-muted)' }}>
        {close.submitted_by && (
          <div>
            <span>Envió: </span>
            <strong style={{ fontWeight: 600, color: 'var(--text-main)' }}>{close.submitted_by}</strong>
          </div>
        )}
        {close.validated_by && (
          <div>
            <span>Validó: </span>
            <strong style={{ fontWeight: 600, color: 'var(--text-main)' }}>{close.validated_by}</strong>
          </div>
        )}
        <div>
          Anotados: {sheet?.anotados_count ?? 0} · Sin anotar: {sheet?.sin_anotar_count ?? 0}
        </div>
      </div>

      {close.area_con_cierre === false && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 10px',
            borderRadius: '10px',
            background: 'var(--warning-soft)',
            border: '1px solid var(--border-warning)',
            color: 'var(--warning)',
            fontSize: '12px',
            fontWeight: 500,
          }}
        >
          <AlertTriangle size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
          <span>{AREA_WITHOUT_CLOSE_NOTICE}</span>
        </div>
      )}

      {close.sin_detalle_por_linea && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12px',
            color: 'var(--text-muted)',
          }}
        >
          <Clock size={14} aria-hidden="true" />
          <span>
            Sin detalle por línea{close.submitted_by ? `: lo envió ${close.submitted_by}` : ''}.
          </span>
        </div>
      )}
    </div>
  );
}
