import React from 'react';
import { RefreshCw } from 'lucide-react';
import { pillButton, disabledButton } from './kitchenMeatStyles';

/** Título, selector de fecha (hoy por defecto, sin futuras) y botón Actualizar. */
export default function KitchenMeatHeader({ date, today, loading, onDateChange, onRefresh }) {
  return (
    <header style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <h2 className="section-title" style={{ margin: 0, fontSize: '18px', color: 'var(--accent)' }}>
        Carnes de cocina
      </h2>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <input
          id="kitchen-meat-date"
          type="date"
          aria-label="Fecha de la tabla"
          value={date}
          max={today}
          onChange={(event) => onDateChange(event.target.value)}
          style={{
            minHeight: 44,
            flex: 1,
            minWidth: '150px',
            padding: '8px 12px',
            borderRadius: '9999px',
            border: '1px solid var(--border-glass)',
            background: 'var(--surface-soft)',
            color: 'var(--text-main)',
            fontFamily: 'var(--font-body)',
            fontSize: '13px',
          }}
        />
        <button
          id="kitchen-meat-refresh"
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Actualizar"
          style={{ ...pillButton, ...(loading ? disabledButton : {}) }}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Actualizar
        </button>
      </div>
    </header>
  );
}
