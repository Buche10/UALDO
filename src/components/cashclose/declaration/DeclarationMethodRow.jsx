import React from 'react';

/**
 * Fila de un medio en la declaración a ciegas (Brief 70p): solo la etiqueta y el
 * campo donde el jefe escribe lo que contó. No muestra lo esperado ni la
 * diferencia, porque el conteo se hace sin ver lo de RunFood.
 */
export default function DeclarationMethodRow({
  medio,
  etiqueta,
  help = '',
  value,
  onChange,
}) {
  return (
    <div
      className="glass-card"
      style={{
        padding: '12px 16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '8px',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: '1 1 160px' }}>
        <label
          htmlFor={`medio_${medio}`}
          style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}
        >
          {etiqueta || medio}
        </label>
        {help && (
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {help}
          </span>
        )}
      </div>
      <input
        id={`medio_${medio}`}
        type="text"
        inputMode="decimal"
        value={value}
        placeholder="0.00"
        onChange={(e) => onChange(medio, e.target.value)}
        style={{
          width: '110px',
          padding: '8px 10px',
          borderRadius: '8px',
          border: '1px solid var(--border-glass)',
          background: 'var(--bg-input, var(--chip-bg))',
          color: 'var(--text-main)',
          fontSize: '13px',
          textAlign: 'right',
        }}
      />
    </div>
  );
}
