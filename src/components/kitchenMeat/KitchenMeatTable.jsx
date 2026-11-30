import React from 'react';
import { formatQuantity, formatSignedQuantity } from './kitchenMeatHelpers';
import { cardBase, mutedText } from './kitchenMeatStyles';

const COLUMNS = [
  ['habia_ayer', 'Había ayer'],
  ['sacado_de_bodega_ayer', 'Sacado ayer'],
  ['comandas_ayer', 'Comandas ayer'],
  ['quedo_ayer', 'Quedó'],
  ['sacado_hoy', 'Hoy sacado'],
  ['ahora', 'Ahora'],
  ['en_bodega', 'En bodega'],
];

const text = (value) => (value === '' ? '-' : value);

/** Tarjeta de un corte: todas las columnas del día sin desplazamiento horizontal. */
function CutCard({ cut }) {
  const outOfMeat = (cut.ahora?.valor ?? 0) <= 0;
  const otros = cut.otros_ayer;

  return (
    <article style={cardBase} aria-label={`Corte ${cut.nombre ?? ''}`.trim()}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-main)' }}>
          {cut.nombre ?? 'Corte sin nombre'}
        </h3>
        {outOfMeat && (
          <span
            style={{
              padding: '3px 10px',
              borderRadius: '9999px',
              background: 'var(--warning-soft)',
              border: '1px solid var(--border-warning)',
              color: 'var(--warning)',
              fontSize: '11px',
              fontWeight: 600,
            }}
          >
            Sin carne en cocina
          </span>
        )}
      </div>

      <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '1fr auto', rowGap: '6px', columnGap: '12px' }}>
        {COLUMNS.map(([field, label]) => {
          const isComandas = field === 'comandas_ayer';
          const isAhora = field === 'ahora';
          const value = formatQuantity(cut[field]);
          const shown = text(isComandas && value !== '' ? `-${value}` : value);

          return (
            <React.Fragment key={field}>
              <dt style={{ ...mutedText, color: 'var(--text-muted)' }}>{label}</dt>
              <dd
                style={{
                  ...mutedText,
                  textAlign: 'right',
                  fontWeight: isAhora ? 700 : 500,
                  color: isAhora ? 'var(--text-main)' : isComandas ? 'var(--warning)' : 'var(--text-main)',
                }}
              >
                {shown}
                {isAhora && cut.unidad ? ` ${cut.unidad}` : ''}
              </dd>
            </React.Fragment>
          );
        })}
      </dl>

      {otros?.valor !== null && otros?.valor !== undefined && otros.valor !== 0 && (
        <p style={{ ...mutedText, fontSize: '11px', color: 'var(--text-subtle)' }}>
          Merma y ajustes de ayer: {formatSignedQuantity(otros)}
        </p>
      )}
    </article>
  );
}

/** Tabla de cortes: una tarjeta por corte, ordenada como llega del motor. */
export default function KitchenMeatTable({ cuts }) {
  if (cuts.length === 0) {
    return (
      <div style={{ ...cardBase, alignItems: 'center' }}>
        <p style={mutedText}>No hay cortes de carne registrados en este negocio.</p>
      </div>
    );
  }

  return (
    <section aria-label="Tabla de cortes" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {cuts.map((cut) => (
        <CutCard key={cut.inventory_item_id ?? cut.nombre} cut={cut} />
      ))}
    </section>
  );
}
