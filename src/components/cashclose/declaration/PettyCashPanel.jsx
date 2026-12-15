import React, { useState, useEffect, useCallback } from 'react';
import { Plus, RotateCw } from 'lucide-react';
import { formatUsd } from '../../../services/money';
import { getPettyCashDay } from '../../../services/cashCloseClient';
import { todayDateString, daysAgoDateString } from '../../../services/dateStrings';
import CashOutflowDialog from './CashOutflowDialog';
import DeclarationNotice from './DeclarationNotice';
import PettyCashMovementRow from './PettyCashMovementRow';

const GRID_STYLE = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: '8px',
};

const CELL_STYLE = {
  padding: '10px 12px',
  borderRadius: '12px',
  background: 'var(--surface-soft)',
  border: '1px solid var(--border-glass)',
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
};

const HIGHLIGHT_CELL_STYLE = {
  ...CELL_STYLE,
  borderColor: 'var(--accent)',
};

const ACTION_BTN_STYLE = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  padding: '6px 14px',
  borderRadius: '9999px',
  fontSize: '12px',
  fontWeight: 600,
  border: '1px solid var(--border-glass)',
  background: 'var(--chip-bg)',
  color: 'var(--accent)',
  cursor: 'pointer',
};

/**
 * Recuadro de caja chica del día en la pestaña Caja (Brief 74p).
 */
export default function PettyCashPanel({ fecha = 'hoy', isClosed = false, onChanged }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dialogKind, setDialogKind] = useState(null);

  const loadDay = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getPettyCashDay(fecha);
      if (res.ok) {
        setData(res.data);
      } else {
        setError(res.error || 'No se pudo cargar la caja chica.');
      }
    } catch {
      setError('No se pudo cargar la caja chica.');
    } finally {
      setLoading(false);
    }
  }, [fecha]);

  useEffect(() => {
    loadDay();
  }, [loadDay]);

  const resolvedFecha = data?.fecha || (fecha === 'hoy' ? todayDateString() : (fecha === 'ayer' ? daysAgoDateString(1) : fecha));
  const movimientos = data?.movimientos || [];

  return (
    <section aria-label="Caja chica" className="glass-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--text-main)' }}>Caja chica</h4>
        {!isClosed && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => setDialogKind('caja_chica')} style={ACTION_BTN_STYLE}>
              <Plus size={14} aria-hidden="true" />
              <span>Anotar reposición</span>
            </button>
            <button type="button" onClick={() => setDialogKind('gasto_caja_chica')} style={ACTION_BTN_STYLE}>
              <Plus size={14} aria-hidden="true" />
              <span>Anotar gasto</span>
            </button>
          </div>
        )}
      </div>

      {loading && <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>Cargando caja chica...</p>}

      {!loading && error && (
        <div role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: 'var(--error-soft)', border: '1px solid var(--border-error)', color: 'var(--error)', fontSize: '12px' }}>
          <span>{error}</span>
          <button type="button" onClick={loadDay} style={{ ...ACTION_BTN_STYLE, padding: '4px 12px' }}>
            <RotateCw size={12} aria-hidden="true" />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          {!data.configurado ? (
            <DeclarationNotice tone="warning" role="status">{data.mensaje || 'La dueña todavía no cargó el saldo inicial de caja chica.'}</DeclarationNotice>
          ) : (
            <div style={GRID_STYLE}>
              <div style={CELL_STYLE}>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Quedó de ayer</span>
                <strong style={{ fontSize: '14px', color: 'var(--text-main)' }}>{formatUsd(data.saldoAnterior)}</strong>
              </div>
              <div style={CELL_STYLE}>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Entró</span>
                <strong style={{ fontSize: '14px', color: 'var(--text-main)' }}>{formatUsd(data.ingresos)}</strong>
              </div>
              <div style={CELL_STYLE}>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Salió</span>
                <strong style={{ fontSize: '14px', color: 'var(--text-main)' }}>{formatUsd(data.egresos)}</strong>
              </div>
              <div style={HIGHLIGHT_CELL_STYLE}>
                <span style={{ fontSize: '11px', color: 'var(--accent)', fontWeight: 600 }}>Queda en caja chica</span>
                <strong style={{ fontSize: '15px', color: 'var(--text-main)' }}>{formatUsd(data.saldo)}</strong>
              </div>
            </div>
          )}

          {movimientos.length === 0 ? (
            <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>
              {fecha === 'ayer' ? 'No hubo movimientos de caja chica ayer.' : 'Todavía no hay movimientos de caja chica hoy.'}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {movimientos.map((item) => (
                <PettyCashMovementRow
                  key={item.id}
                  item={item}
                  canVoid={!isClosed}
                  onVoided={() => {
                    loadDay();
                    onChanged?.();
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}

      {dialogKind && (
        <CashOutflowDialog
          fecha={resolvedFecha}
          kindFijo={dialogKind}
          onClose={() => setDialogKind(null)}
          onSaved={() => {
            loadDay();
            onChanged?.();
          }}
        />
      )}
    </section>
  );
}
