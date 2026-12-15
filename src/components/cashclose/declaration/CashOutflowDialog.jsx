import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, RefreshCw } from 'lucide-react';
import {
  OUTFLOW_KINDS,
  REQUIRED_OUTFLOW_COUNTERPARTY_KINDS,
  createCashOutflow,
} from '../../../services/cashCloseClient';

function generateClientUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function extractFieldErrors(res) {
  const raw = res?.fieldErrors || res?.data?.errors;
  if (!raw || typeof raw !== 'object') return {};
  const mapped = {};
  for (const [key, val] of Object.entries(raw)) {
    mapped[key] = Array.isArray(val) ? val[0] : String(val);
  }
  return mapped;
}

export default function CashOutflowDialog({ fecha, onClose, onSaved }) {
  const clientUuidRef = useRef(generateClientUuid());
  const [kind, setKind] = useState('pago_efectivo');
  const [counterparty, setCounterparty] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const requiresCounterparty = REQUIRED_OUTFLOW_COUNTERPARTY_KINDS.has(kind);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setSubmitting(true);

    const res = await createCashOutflow(
      { business_date: fecha, kind, counterparty, amount, note },
      clientUuidRef.current
    );
    setSubmitting(false);

    if (res.ok) {
      onSaved?.();
      onClose?.();
      return;
    }

    const fErrors = extractFieldErrors(res);
    setFieldErrors(fErrors);
    setError(res.error || 'No se pudo registrar la salida.');
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="outflow-dialog-title"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--overlay)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 200,
        padding: '16px',
      }}
    >
      <div
        className="glass-card"
        style={{
          maxWidth: '420px',
          width: '100%',
          maxHeight: 'calc(100dvh - 32px)',
          overflowY: 'auto',
          padding: '20px',
          paddingBottom: 'calc(var(--safe-bottom, 0px) + 20px)',
          background: 'var(--bg-card, var(--ualdo-blanco))',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h4 id="outflow-dialog-title" style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-main)' }}>
            Agregar salida de caja
          </h4>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px' }}
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div role="alert" style={{ padding: '8px 12px', borderRadius: '10px', background: 'var(--error-soft)', border: '1px solid var(--border-error)', color: 'var(--error)', fontSize: '12px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label htmlFor="outflow_kind" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>
              Tipo
            </label>
            <select
              id="outflow_kind"
              className="form-input"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              {OUTFLOW_KINDS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label htmlFor="outflow_counterparty" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>
              {requiresCounterparty ? 'A quién (obligatorio)' : 'A quién (opcional)'}
            </label>
            <input
              id="outflow_counterparty"
              type="text"
              className="form-input"
              maxLength={120}
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder={kind === 'adelanto_personal' ? 'Nombre del trabajador' : 'Proveedor o detalle'}
            />
            {fieldErrors.counterparty && (
              <span role="alert" style={{ fontSize: '11px', color: 'var(--error)' }}>{fieldErrors.counterparty}</span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label htmlFor="outflow_amount" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>
              Monto (USD)
            </label>
            <input
              id="outflow_amount"
              type="text"
              inputMode="decimal"
              className="form-input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
            {fieldErrors.amount && (
              <span role="alert" style={{ fontSize: '11px', color: 'var(--error)' }}>{fieldErrors.amount}</span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label htmlFor="outflow_note" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>
              Nota (opcional)
            </label>
            <input
              id="outflow_note"
              type="text"
              className="form-input"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Hasta 200 caracteres"
            />
            {fieldErrors.note && (
              <span role="alert" style={{ fontSize: '11px', color: 'var(--error)' }}>{fieldErrors.note}</span>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary"
              style={{ padding: '10px 16px', borderRadius: '9999px', fontSize: '12px', fontWeight: 600, border: '1px solid var(--border-glass)', background: 'var(--chip-bg)', color: 'var(--text-main)', cursor: 'pointer' }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary"
              style={{ padding: '10px 18px', borderRadius: '9999px', fontSize: '12px', fontWeight: 600, border: 'none', background: 'var(--accent)', color: 'var(--bg-dark)', cursor: submitting ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              {submitting && <RefreshCw size={13} className="spin" />}
              <span>{submitting ? 'Guardando...' : 'Guardar salida'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
