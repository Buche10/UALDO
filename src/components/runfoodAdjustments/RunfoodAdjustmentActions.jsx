import React from 'react';
import { CheckCircle2, Download, Save } from 'lucide-react';

const PILL = {
  padding: '8px 14px',
  borderRadius: '9999px',
  border: 'none',
  fontSize: '12px',
  fontWeight: 600,
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  cursor: 'pointer',
};

function secondary(disabled) {
  return {
    ...PILL,
    background: 'var(--chip-bg)',
    border: '1px solid var(--border-glass)',
    color: 'var(--accent)',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.6 : 1,
  };
}

/** Acciones de la hoja: guardar, marcar como pasada y descargar el CSV. */
export default function RunfoodAdjustmentActions({
  sheet,
  native = false,
  busy = null,
  onSave,
  onMark,
  onDownload,
}) {
  const canSave = Boolean(sheet) && sheet.guardada === false && sheet.estado === 'lista';
  const canMark = Boolean(sheet) && sheet.guardada === true && sheet.estado === 'abierta' && Boolean(sheet.id);
  const canCsv = Boolean(sheet) && sheet.guardada === true && Boolean(sheet.id);

  if (!canSave && !canMark && !canCsv) return null;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
      {canSave && (
        <button
          type="button"
          onClick={onSave}
          disabled={Boolean(busy)}
          style={{ ...PILL, background: 'var(--primary)', color: 'var(--on-primary)', opacity: busy ? 0.6 : 1, cursor: busy ? 'not-allowed' : 'pointer' }}
        >
          <Save size={14} aria-hidden="true" />
          <span>{busy === 'save' ? 'Guardando...' : 'Guardar hoja'}</span>
        </button>
      )}

      {canMark && (
        <button
          type="button"
          onClick={onMark}
          disabled={Boolean(busy)}
          style={{ ...PILL, background: 'var(--primary)', color: 'var(--on-primary)', opacity: busy ? 0.6 : 1, cursor: busy ? 'not-allowed' : 'pointer' }}
        >
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>Marcar como pasada a RunFood</span>
        </button>
      )}

      {canCsv && !native && (
        <button type="button" onClick={onDownload} disabled={Boolean(busy)} style={secondary(Boolean(busy))}>
          <Download size={14} aria-hidden="true" />
          <span>{busy === 'download' ? 'Descargando...' : 'Descargar CSV'}</span>
        </button>
      )}

      {canCsv && native && (
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          Descarga el CSV desde el navegador del computador.
        </span>
      )}
    </div>
  );
}
