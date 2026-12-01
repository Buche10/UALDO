import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Check, X } from 'lucide-react';
import {
  CENTER_CARD,
  ERROR_ALERT,
  PILL_DANGER,
  PILL_PRIMARY,
  PILL_SOFT,
  SUCCESS_ALERT,
  disabledStyle,
} from './ingresoStyles';

/** Aviso de error con botón de reintento (Brief 63p). */
export function ErrorAlert({ error, onRetry }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      style={{ ...ERROR_ALERT, padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <AlertCircle size={14} aria-hidden="true" />
        <span>{error}</span>
      </span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          style={{ padding: '4px 10px', borderRadius: '9999px', border: 'none', background: 'var(--error)', color: 'var(--on-primary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}
        >
          <RefreshCw size={12} aria-hidden="true" />
          <span>Reintentar</span>
        </button>
      )}
    </div>
  );
}

export function Notice({ text }) {
  if (!text) return null;
  return <div role="status" style={SUCCESS_ALERT}>{text}</div>;
}

export function LoadingCard({ text }) {
  return <div className="glass-card" style={{ ...CENTER_CARD, padding: '30px' }}>{text}</div>;
}

export function EmptyCard({ text }) {
  return <div className="glass-card" style={CENTER_CARD}>{text}</div>;
}

/** "Aceptar" y "Rechazar" de un pendiente. */
export function PendingActions({ busy, onAccept, onReject }) {
  return (
    <>
      <button
        type="button"
        onClick={onAccept}
        disabled={busy}
        style={{ ...PILL_PRIMARY, ...disabledStyle(busy) }}
      >
        <Check size={14} aria-hidden="true" />
        <span>Aceptar</span>
      </button>
      <button
        type="button"
        onClick={onReject}
        disabled={busy}
        style={{ ...PILL_DANGER, ...disabledStyle(busy) }}
      >
        <X size={14} aria-hidden="true" />
        <span>Rechazar</span>
      </button>
    </>
  );
}

export function SoftButton({ children, onClick, disabled = false, type = 'button' }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} style={{ ...PILL_SOFT, ...disabledStyle(disabled) }}>
      {children}
    </button>
  );
}
