import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, RefreshCw } from 'lucide-react';
import { generateClientUuid } from '../../../hooks/useCashMovementSubmit';
import {
  OUTFLOW_KINDS,
  REQUIRED_OUTFLOW_COUNTERPARTY_KINDS,
  createCashOutflow,
} from '../../../services/cashCloseClient';
import DeclarationNotice from './DeclarationNotice';
import DialogField from './DialogField';

function extractFieldErrors(res) {
  const raw = res?.fieldErrors || res?.data?.errors;
  if (!raw || typeof raw !== 'object') return {};
  const mapped = {};
  for (const [key, val] of Object.entries(raw)) {
    mapped[key] = Array.isArray(val) ? val[0] : String(val);
  }
  return mapped;
}

export default function CashOutflowDialog({ fecha, onClose, onSaved, kindFijo = null }) {
  const clientUuidRef = useRef(generateClientUuid());
  const [kind, setKind] = useState(() => kindFijo || 'pago_efectivo');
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

    try {
      const res = await createCashOutflow(
        { business_date: fecha, kind, counterparty, amount, note },
        clientUuidRef.current
      );

      if (res.ok) {
        onSaved?.();
        onClose?.();
        return;
      }

      setFieldErrors(extractFieldErrors(res));
      setError(res.error || 'No se pudo registrar la salida.');
    } catch {
      setError('No se pudo registrar la salida. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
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

        {error && <DeclarationNotice>{error}</DeclarationNotice>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {!kindFijo && (
            <DialogField id="outflow_kind" label="Tipo">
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
            </DialogField>
          )}

          <DialogField
            id="outflow_counterparty"
            label={requiresCounterparty ? 'A quién (obligatorio)' : 'A quién (opcional)'}
            error={fieldErrors.counterparty}
          >
            <input
              id="outflow_counterparty"
              type="text"
              className="form-input"
              maxLength={120}
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder={kind === 'adelanto_personal' ? 'Nombre del trabajador' : 'Proveedor o detalle'}
            />
          </DialogField>

          <DialogField id="outflow_amount" label="Monto (USD)" error={fieldErrors.amount}>
            <input
              id="outflow_amount"
              type="text"
              inputMode="decimal"
              className="form-input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
          </DialogField>

          <DialogField id="outflow_note" label="Nota (opcional)" error={fieldErrors.note}>
            <input
              id="outflow_note"
              type="text"
              className="form-input"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Hasta 200 caracteres"
            />
          </DialogField>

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
