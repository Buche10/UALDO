import React from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import { useRunfoodComparison } from '../../hooks/useRunfoodComparison';
import RunfoodComparisonStatus from './RunfoodComparisonStatus';
import RunfoodComparisonActions from './RunfoodComparisonActions';
import RunfoodComparisonLine from './RunfoodComparisonLine';
import RunfoodComparisonBlocks from './RunfoodComparisonBlocks';

const ALERT_STYLE = { padding: '10px 12px', borderRadius: '10px', fontSize: '12px' };

/** Más > Diferencias con RunFood (Brief 65p). */
export default function RunfoodComparisonView({ initialDate, onBack }) {
  const view = useRunfoodComparison(initialDate);

  if (!view.allowed) {
    return (
      <div className="glass-card" style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
        No tienes permiso para ver las diferencias con RunFood.
      </div>
    );
  }

  const lineas = Array.isArray(view.data?.lineas) ? view.data.lineas : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Volver"
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: '4px' }}
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--text-main)' }}>
            Diferencias con RunFood
          </h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="date"
            aria-label="Fecha"
            value={view.date}
            max={view.today}
            onChange={(e) => view.setDate(e.target.value)}
            style={{
              padding: '6px 10px',
              borderRadius: '9999px',
              border: '1px solid var(--border-glass)',
              background: 'var(--bg-input)',
              color: 'var(--text-main)',
              fontSize: '12px',
            }}
          />
          <button
            type="button"
            onClick={() => view.reload(view.date)}
            disabled={view.loading}
            aria-label="Actualizar"
            style={{
              padding: '7px',
              borderRadius: '9999px',
              border: '1px solid var(--border-glass)',
              background: 'var(--chip-bg)',
              color: 'var(--text-main)',
              cursor: 'pointer',
              display: 'flex',
            }}
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {view.loading && (
        <div className="glass-card" style={{ padding: '28px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
          Cargando diferencias con RunFood...
        </div>
      )}

      {!view.loading && view.error && (
        <div
          role="alert"
          style={{
            ...ALERT_STYLE,
            background: 'var(--error-soft)',
            border: '1px solid var(--border-error)',
            color: 'var(--error)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertCircle size={14} />
            {view.error}
          </span>
          <button
            type="button"
            onClick={() => view.reload(view.date)}
            style={{ padding: '4px 10px', borderRadius: '9999px', border: 'none', background: 'var(--error)', color: 'var(--on-primary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}
          >
            Reintentar
          </button>
        </div>
      )}

      {!view.loading && !view.error && view.data && (
        <>
          <RunfoodComparisonStatus data={view.data} />
          <RunfoodComparisonActions lineas={lineas} busy={view.busy} onAcceptAll={view.acceptAll} />

          {view.actionError && (
            <div role="alert" style={{ ...ALERT_STYLE, background: 'var(--error-soft)', border: '1px solid var(--border-error)', color: 'var(--error)' }}>
              {view.actionError}
            </div>
          )}

          {view.notice && (
            <div role="status" style={{ ...ALERT_STYLE, background: 'var(--success-soft)', border: '1px solid var(--border-success)', color: 'var(--success)' }}>
              {view.notice}
            </div>
          )}

          {lineas.length === 0 && view.data.estado === 'decidida' && (
            <div className="glass-card" style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--text-subtle)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
              <CheckCircle2 size={20} aria-hidden="true" />
              <span>No hay diferencias con RunFood en esta fecha.</span>
            </div>
          )}

          {lineas.map((line) => (
            <RunfoodComparisonLine key={line.id} line={line} busy={view.busy} onDecide={view.decide} />
          ))}

          <RunfoodComparisonBlocks data={view.data} />
        </>
      )}
    </div>
  );
}
