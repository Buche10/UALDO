import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { formatQuantity } from '../../services/quantityFormat';

function CollapsibleBlock({ title, count, children }) {
  const [open, setOpen] = useState(false);
  if (count === 0) return null;

  return (
    <div className="glass-card" style={{ padding: '12px 14px' }}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        style={{
          width: '100%',
          background: 'none',
          border: 'none',
          padding: 0,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          color: 'var(--text-main)',
          fontSize: '13px',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        <span>{title} ({count})</span>
        {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
      </button>
      {open && <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>{children}</div>}
    </div>
  );
}

/** Secciones plegables informativas al pie de la comparación (Brief 65p). */
export default function RunfoodComparisonBlocks({ data }) {
  if (!data) return null;

  const noContados = Array.isArray(data.no_contados) ? data.no_contados : [];
  const sinMapeo = Array.isArray(data.sin_mapeo) ? data.sin_mapeo : [];
  const revisar = Array.isArray(data.revisar_a_mano) ? data.revisar_a_mano : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <CollapsibleBlock title="No se contaron hoy" count={noContados.length}>
        {noContados.map((item) => (
          <div key={item.inventory_item_id} style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
            <span>{item.nombre || item.descripcion}</span>
            <span>RunFood: {formatQuantity(item.existencia)}</span>
          </div>
        ))}
      </CollapsibleBlock>

      <CollapsibleBlock title="En RunFood sin insumo de Ualdo" count={sinMapeo.length}>
        {sinMapeo.map((item) => (
          <div key={item.runfood_articulo_id} style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
            <span>{item.descripcion || item.codigo}</span>
            <span>{formatQuantity(item.existencia)}</span>
          </div>
        ))}
      </CollapsibleBlock>

      <CollapsibleBlock title="Revisar a mano" count={revisar.length}>
        {revisar.map((group) => (
          <div key={group.inventory_item_id} style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {group.nombre} ({group.articulos?.length || 0} artículos en RunFood)
          </div>
        ))}
      </CollapsibleBlock>
    </div>
  );
}
