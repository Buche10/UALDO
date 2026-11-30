import React from 'react';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';

const STATUS_BOX = {
  padding: '12px 14px',
  borderRadius: '12px',
  fontSize: '13px',
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
};

/** Estado de la comparación contra RunFood y aviso de mesas abiertas (Brief 65p). */
export default function RunfoodComparisonStatus({ data }) {
  if (!data) return null;

  const { estado, discrepancias, hay_mesas_abiertas: openTables } = data;
  let message = 'Aún no se envían todos los cierres de esta fecha.';
  let icon = <Clock size={16} aria-hidden="true" />;
  let palette = {
    background: 'var(--chip-bg)',
    border: '1px solid var(--border-glass)',
    color: 'var(--text-muted)',
  };

  if (estado === 'sin_foto') {
    message = 'No hay lectura de RunFood del cierre. Revisa que el PC del local esté prendido.';
    icon = <AlertTriangle size={16} aria-hidden="true" />;
    palette = {
      background: 'var(--warning-soft)',
      border: '1px solid var(--border-warning)',
      color: 'var(--warning)',
    };
  } else if (estado === 'abierta') {
    const label = discrepancias === 1 ? 'diferencia' : 'diferencias';
    message = `${discrepancias} ${label} por revisar.`;
    icon = <AlertTriangle size={16} aria-hidden="true" />;
    palette = {
      background: 'var(--warning-soft)',
      border: '1px solid var(--border-warning)',
      color: 'var(--warning)',
    };
  } else if (estado === 'decidida') {
    message = 'Todo revisado. Ya puedes validar el cierre.';
    icon = <CheckCircle2 size={16} aria-hidden="true" />;
    palette = {
      background: 'var(--success-soft)',
      border: '1px solid var(--border-success)',
      color: 'var(--success)',
    };
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ ...STATUS_BOX, ...palette }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
          {icon}
          <span>{message}</span>
        </div>
      </div>

      {openTables && (
        <div
          role="status"
          style={{
            ...STATUS_BOX,
            background: 'var(--warning-soft)',
            border: '1px solid var(--border-warning)',
            color: 'var(--warning)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
            <AlertTriangle size={15} aria-hidden="true" />
            <span>Había mesas abiertas al cerrar: RunFood puede no haber descontado todo.</span>
          </div>
        </div>
      )}
    </div>
  );
}
