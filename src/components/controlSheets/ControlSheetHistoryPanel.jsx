import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, RefreshCw } from 'lucide-react';
import { getEntries } from '../../services/controlSheetsClient';
import { formatQuantity } from '../../services/quantityFormat';
import { channelLabel, stageLabel } from './controlSheetStatus';

/**
 * Panel con el historial de un producto en un cierre (Brief 48p).
 * Solo pide el historial cuando se abre, nunca antes.
 */

function entryMeta(entry) {
  return [entry.user, entry.hora, channelLabel(entry.channel), stageLabel(entry.stage)]
    .filter(Boolean)
    .join(' · ');
}

export default function ControlSheetHistoryPanel({ countId, item, onClose }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const closeRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getEntries(countId, item?.item_id);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'No se pudo cargar el historial.');
      return;
    }
    setEntries(Array.isArray(res.data) ? res.data : []);
  }, [countId, item?.item_id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    closeRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--overlay)',
        backdropFilter: 'blur(8px)',
        zIndex: 1250,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-history-title"
        className="glass-card"
        style={{
          width: '100%',
          maxWidth: '440px',
          maxHeight: '80vh',
          overflowY: 'auto',
          padding: '18px',
          borderRadius: '16px',
          border: '1px solid var(--border-glow)',
          background: 'var(--bg-glass)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
          <div>
            <h3 id="sheet-history-title" style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--text-main)' }}>
              {item?.name || 'Producto'}
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
              Historial en este cierre{item?.unit ? ` · ${item.unit}` : ''}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar historial"
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '2px' }}
          >
            <X size={18} />
          </button>
        </div>

        {loading && (
          <div style={{ padding: '18px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
            Cargando el historial...
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              background: 'var(--error-soft)',
              border: '1px solid var(--border-error)',
              color: 'var(--error)',
              fontSize: '12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={load}
              style={{
                padding: '4px 10px',
                borderRadius: '9999px',
                border: 'none',
                background: 'var(--error)',
                color: 'var(--on-primary)',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <RefreshCw size={12} />
              <span>Reintentar</span>
            </button>
          </div>
        )}

        {!loading && !error && entries.length === 0 && (
          <div style={{ padding: '18px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '13px' }}>
            Este producto no tiene historial en este cierre.
          </div>
        )}

        {!loading && !error && entries.map((entry, index) => (
          <div
            key={`${entry.at || entry.hora || 'entrada'}-${index}`}
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              background: 'var(--surface-soft)',
              border: '1px solid var(--border-glass)',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              fontSize: '12px',
              color: 'var(--text-main)',
            }}
          >
            <div style={{ fontWeight: 600 }}>
              Cantidad: {formatQuantity(entry.quantity)}
              {entry.previous_quantity !== null ? ` · Antes: ${formatQuantity(entry.previous_quantity)}` : ''}
            </div>
            <div style={{ color: 'var(--text-muted)' }}>{entryMeta(entry) || 'Sin datos del autor'}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
