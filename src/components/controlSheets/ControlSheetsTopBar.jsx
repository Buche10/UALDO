import React from 'react';
import { ArrowLeft, ClipboardList } from 'lucide-react';

/** Cabecera de Más > Planillas: volver, título y fecha consultada. */
export default function ControlSheetsTopBar({ onBack, date, today, onDateChange }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px' }}
          >
            <ArrowLeft size={20} />
          </button>
        )}
        <ClipboardList size={22} color="var(--accent)" aria-hidden="true" />
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-main)' }}>Planillas</h2>
          <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>Lo que anotó el equipo en cada planilla</p>
        </div>
      </div>

      <div>
        <label htmlFor="sheets-date" style={{ display: 'block', fontSize: '11px', color: 'var(--text-subtle)', marginBottom: '2px' }}>
          Fecha
        </label>
        <input
          id="sheets-date"
          type="date"
          value={date}
          max={today}
          onChange={(event) => {
            const value = event.target.value;
            if (value && value <= today) onDateChange(value);
          }}
          style={{ padding: '6px', borderRadius: '8px', background: 'var(--bg-card)', border: '1px solid var(--border-glass)', color: 'var(--text-main)', fontSize: '12px' }}
        />
      </div>
    </div>
  );
}
