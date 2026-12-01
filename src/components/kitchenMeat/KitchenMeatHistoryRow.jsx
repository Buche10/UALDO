import React from 'react';
import { formatDisplayDate, formatSignedQuantity } from './kitchenMeatHelpers';
import { cardBase, mutedText } from './kitchenMeatStyles';

/** Un movimiento de cocina con fecha, hora, usuario, tipo, cantidad y lote. */
export default function KitchenMeatHistoryRow({ movement }) {
  const rows = [
    ['Tipo', movement.tipo],
    ['Corte', movement.corte],
    ['Cantidad', formatSignedQuantity(movement.cantidad)],
    ['Lote', movement.lote],
    ['Motivo', movement.motivo],
  ];

  return (
    <li style={{ ...cardBase, gap: '6px', listStyle: 'none' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: '13px', color: 'var(--text-main)' }}>{movement.usuario ?? 'Sin usuario'}</strong>
        <span style={mutedText}>
          {formatDisplayDate(movement.fecha)} {movement.hora ?? ''}
        </span>
      </div>
      <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: '10px', rowGap: '2px' }}>
        {rows
          .filter(([, value]) => value !== null && value !== undefined && value !== '')
          .map(([label, value]) => (
            <React.Fragment key={label}>
              <dt style={{ ...mutedText, color: 'var(--text-subtle)' }}>{label}</dt>
              <dd style={{ ...mutedText, color: 'var(--text-main)' }}>{value}</dd>
            </React.Fragment>
          ))}
      </dl>
    </li>
  );
}
