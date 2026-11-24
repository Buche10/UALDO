import React from 'react';
import { ChevronDown } from 'lucide-react';
import { formatQuantity } from '../../services/quantityFormat';

function articlesText(group) {
  return (Array.isArray(group?.articulos) ? group.articulos : [])
    .map((article) => [article.codigo, article.descripcion].filter(Boolean).join(' · '))
    .filter(Boolean)
    .join(', ');
}

/** Bloques aparte de la hoja: revisar a mano, sin mapeo y existencias negativas. */
export default function RunfoodAdjustmentBlocks({ sheet }) {
  const revisar = Array.isArray(sheet?.revisar_a_mano) ? sheet.revisar_a_mano : [];
  const sinMapeo = Array.isArray(sheet?.sin_mapeo) ? sheet.sin_mapeo : [];
  const negativos = Number(sheet?.negativos_en_runfood) || 0;

  if (revisar.length === 0 && sinMapeo.length === 0 && negativos === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {revisar.length > 0 && (
        <details
          style={{
            padding: '10px 14px',
            borderRadius: '12px',
            background: 'var(--surface-soft)',
            border: '1px solid var(--border-glass)',
            fontSize: '12px',
            color: 'var(--text-main)',
          }}
        >
          <summary style={{ cursor: 'pointer', fontWeight: 600, listStyle: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ChevronDown size={15} aria-hidden="true" />
            Revisar a mano ({revisar.length})
          </summary>
          <p style={{ margin: '8px 0', color: 'var(--text-muted)' }}>
            Varios artículos de RunFood corresponden al mismo insumo. No se puede repartir el stock; revísalo a mano.
          </p>
          <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {revisar.map((group, index) => (
              <li key={`${group.inventory_item_id || 'insumo'}-${index}`}>
                <span style={{ fontWeight: 600 }}>{group.nombre || 'Insumo sin nombre'}</span>
                {group.unidad ? ` (${group.unidad})` : ''}: {articlesText(group) || 'Sin artículos'}
              </li>
            ))}
          </ul>
        </details>
      )}

      {sinMapeo.length > 0 && (
        <details
          style={{
            padding: '10px 14px',
            borderRadius: '12px',
            background: 'var(--surface-soft)',
            border: '1px solid var(--border-glass)',
            fontSize: '12px',
            color: 'var(--text-main)',
          }}
        >
          <summary style={{ cursor: 'pointer', fontWeight: 600, listStyle: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ChevronDown size={15} aria-hidden="true" />
            Sin mapeo ({sinMapeo.length})
          </summary>
          <p style={{ margin: '8px 0', color: 'var(--text-muted)' }}>
            Estos artículos de RunFood tienen existencia pero todavía no están ligados a un insumo de Ualdo.
          </p>
          <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {sinMapeo.map((row, index) => (
              <li key={`${row.runfood_articulo_id || 'articulo'}-${index}`}>
                {[row.codigo, row.descripcion].filter(Boolean).join(' · ') || 'Artículo sin nombre'}: {formatQuantity(row.existencia)}
              </li>
            ))}
          </ul>
        </details>
      )}

      {negativos > 0 && (
        <p style={{ margin: 0, fontSize: '12px', color: 'var(--warning)' }}>
          Hay {negativos} {negativos === 1 ? 'artículo' : 'artículos'} con existencia negativa en RunFood.
        </p>
      )}
    </div>
  );
}
