import React from 'react';

const LABEL_STYLE = { fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' };
const ERROR_STYLE = { fontSize: '11px', color: 'var(--error)' };

/**
 * Campo etiquetado del diálogo de salidas de caja (Brief 72p_fix): muestra el
 * error 422 que devuelve el motor debajo del control.
 */
export default function DialogField({ id, label, error, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label htmlFor={id} style={LABEL_STYLE}>
        {label}
      </label>
      {children}
      {error && (
        <span role="alert" style={ERROR_STYLE}>
          {error}
        </span>
      )}
    </div>
  );
}
