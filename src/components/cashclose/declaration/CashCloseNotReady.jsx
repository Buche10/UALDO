import React from 'react';
import { Clock } from 'lucide-react';

/**
 * Aviso cuando el cierre del día todavía no existe en Ualdo (Brief 70p_fix):
 * el agente del local lo envía recién cuando la caja se cierra en RunFood.
 */
export default function CashCloseNotReady({ onRetry, retrying = false }) {
  return (
    <div
      className="glass-card"
      role="status"
      style={{ padding: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', textAlign: 'center' }}
    >
      <Clock size={28} color="var(--accent)" aria-hidden="true" />
      <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: 'var(--text-main)' }}>
        La caja de este día todavía no llega de RunFood
      </h4>
      <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
        Primero cierra la caja en RunFood. Ualdo la recibe a los pocos minutos y aquí podrás declarar lo que contaste.
      </p>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="btn-secondary"
        style={{ marginTop: '4px', minHeight: '44px', padding: '8px 20px', borderRadius: '9999px', fontSize: '13px', fontWeight: 600 }}
      >
        {retrying ? 'Revisando...' : 'Revisar de nuevo'}
      </button>
    </div>
  );
}
