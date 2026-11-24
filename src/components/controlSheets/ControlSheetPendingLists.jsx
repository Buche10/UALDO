import React from 'react';
import { XCircle, ChevronDown } from 'lucide-react';

/**
 * Listas del final de la planilla (Brief 48p y 59_fix): lo que se pidió y no se
 * anotó, y aparte, plegado, lo que no se pidió porque no había existencia.
 */

function PendingRow({ row }) {
  return (
    <li style={{ display: 'flex', flexDirection: 'column', gap: '1px', fontSize: '12px', color: 'var(--text-main)' }}>
      <span>{row.name || 'Producto sin nombre'}</span>
      {row.section && <span style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>{row.section}</span>}
    </li>
  );
}

export default function ControlSheetPendingLists({ sheet }) {
  const close = sheet?.close || {};
  const sinAnotar = Array.isArray(sheet?.sin_anotar) ? sheet.sin_anotar : [];
  const noPedidos = Array.isArray(sheet?.no_pedidos) ? sheet.no_pedidos : [];
  const desconocidos = sheet?.desconocidos_count || 0;

  if (close.area_con_cierre === false) {
    return null;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <section
        style={{
          padding: '12px 14px',
          borderRadius: '12px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-glass)',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }}
      >
        <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <XCircle size={15} aria-hidden="true" />
          Faltó anotar
        </h4>
        {sinAnotar.length === 0 ? (
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>No faltó nada por anotar.</p>
        ) : (
          <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {sinAnotar.map((row, index) => (
              <PendingRow key={`${row.item_id || 'fila'}-${index}`} row={row} />
            ))}
          </ul>
        )}
      </section>

      {noPedidos.length > 0 && (
        <details
          style={{
            padding: '10px 14px',
            borderRadius: '12px',
            background: 'var(--surface-soft)',
            border: '1px solid var(--border-glass)',
            color: 'var(--text-muted)',
            fontSize: '12px',
          }}
        >
          <summary
            style={{
              cursor: 'pointer',
              fontWeight: 600,
              color: 'var(--text-muted)',
              listStyle: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ChevronDown size={15} aria-hidden="true" />
            No se pidieron ({noPedidos.length})
          </summary>
          <ul style={{ margin: '8px 0 0 0', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {noPedidos.map((row, index) => (
              <PendingRow key={`${row.item_id || 'fila'}-${index}`} row={row} />
            ))}
          </ul>
        </details>
      )}

      {desconocidos > 0 && (
        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-subtle)' }}>
          Cierre anterior al registro detallado: no se puede saber qué faltó.
        </p>
      )}
    </div>
  );
}
