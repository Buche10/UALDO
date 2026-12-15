import React from 'react';
import { formatUsd } from '../../../services/money';
import { DIFFERENCE_CAUSE_LABELS } from '../../../services/cashCloseClient';

const FILA = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', borderBottom: '1px solid var(--border-glass)', paddingBottom: '6px' };

/**
 * Resumen de lo declarado cuando el cierre ya está cerrado o en revisión
 * (Brief 72p). El jefe declara por medio, pero el cuadre sigue siendo por
 * grupo: aquí se ve lo esperado y lo declarado de cada grupo del Libro.
 */
export default function CashDeclarationSummary({ declaration, estado, medios, salidas }) {
  const totalSalidas = salidas.reduce((acc, s) => acc + (Number(s?.monto) || 0), 0);
  const propinas = declaration?.propinas ?? 0;

  return (
    <div className="glass-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>Resumen declarado</h4>
      {medios.map((m) => (
        <div key={m.medio} style={FILA}>
          <span style={{ textTransform: 'capitalize' }}>{m.etiqueta || m.medio}</span>
          <div style={{ display: 'flex', gap: '12px' }}>
            {m.esperado !== null && m.esperado !== undefined && (
              <span style={{ color: 'var(--text-muted)' }}>Esp: {formatUsd(m.esperado)}</span>
            )}
            <span>Decl: <strong>{formatUsd(m.declarado)}</strong></span>
          </div>
        </div>
      ))}
      <div style={FILA}>
        <span>Propinas declaradas</span>
        <strong>{formatUsd(propinas)}</strong>
      </div>
      <div style={{ ...FILA, borderBottom: 'none', paddingBottom: '2px' }}>
        <span>Salidas registradas</span>
        <strong>{formatUsd(totalSalidas)}</strong>
      </div>
      {estado === 'revision' && declaration?.difference_cause && (
        <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--warning)' }}>
          <div><strong>Causa: </strong>{DIFFERENCE_CAUSE_LABELS[declaration.difference_cause] || declaration.difference_cause}</div>
          {declaration.difference_explanation && <div><strong>Explicación: </strong>{declaration.difference_explanation}</div>}
        </div>
      )}
    </div>
  );
}
