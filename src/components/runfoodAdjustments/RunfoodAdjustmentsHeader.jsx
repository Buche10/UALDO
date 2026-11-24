import React from 'react';
import { ArrowLeft, ArrowLeftRight, RefreshCw } from 'lucide-react';

/** Cabecera de Más > Ajustes de RunFood: volver, título, fecha y actualizar. */
export default function RunfoodAdjustmentsHeader({
  onBack,
  date,
  today,
  onDateChange,
  onRefresh,
  refreshing = false,
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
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
        <ArrowLeftRight size={22} color="var(--accent)" aria-hidden="true" />
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-main)' }}>Ajustes de RunFood</h2>
          <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>Qué igualar en RunFood según lo contado</p>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
        <div>
          <label htmlFor="runfood-date" style={{ display: 'block', fontSize: '11px', color: 'var(--text-subtle)', marginBottom: '2px' }}>
            Fecha
          </label>
          <input
            id="runfood-date"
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

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            style={{
              padding: '7px 12px',
              borderRadius: '9999px',
              border: '1px solid var(--border-glass)',
              background: 'var(--bg-card)',
              color: 'var(--accent)',
              fontSize: '12px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: refreshing ? 'not-allowed' : 'pointer',
            }}
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>Actualizar</span>
          </button>
        )}
      </div>
    </div>
  );
}
