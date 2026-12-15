import React from 'react';
import { formatQuantity } from '../kitchenMeatHelpers';
import SheetArrivalRow from './SheetArrivalRow';
import { cardBase, mutedText, inputBase, labelBase } from '../kitchenMeatStyles';

const PLACES = [
  ['Cocina', 'kitchen'],
  ['Bodega', 'warehouse'],
];
const NO_ARRIVALS = 'Todavía no anotaste llegadas.';

const dash = (quantity) => {
  const value = formatQuantity(quantity);
  return value === '' ? '-' : value;
};

/** Fila "Ayer quedó" con lo contado en cocina y en bodega. */
function YesterdayRow({ ayer }) {
  return (
    <p style={mutedText}>
      <strong style={{ color: 'var(--text-main)', fontWeight: 600 }}>Ayer quedó:</strong>{' '}
      cocina {dash(ayer?.cocina)} · bodega {dash(ayer?.bodega)}
    </p>
  );
}

/** Campo de existencia de una ubicación, con etiqueta propia y error en línea. */
function CountField({ cut, place, label, value, error, busy, onChange }) {
  const id = `sheet-count-${place}-${cut.inventory_item_id}`;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: 0 }}>
      <label htmlFor={id} style={{ ...labelBase, fontSize: '11px' }}>{label}</label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={value}
        disabled={busy}
        placeholder="-"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(place, cut.inventory_item_id, event.target.value)}
        style={{ ...inputBase, minHeight: 44, textAlign: 'center', fontSize: '16px' }}
      />
      {error && (
        <p id={`${id}-error`} role="alert" style={{ ...labelBase, fontSize: '11px', color: 'var(--error)' }}>
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Tarjeta de un corte de la planilla (Brief 71p, sección 3.2): lo de ayer, las
 * llegadas de hoy, lo que pasó a cocina y la existencia al cierre.
 */
export default function SheetCutCard({ cut, drafts, errors, missing, busy, canVoid, onChange, onVoid }) {
  const style = missing
    ? { ...cardBase, border: '1px solid var(--border-warning)', background: 'var(--warning-soft)' }
    : cardBase;

  return (
    <article style={style} aria-label={`Corte ${cut.nombre ?? ''}`.trim()}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-main)' }}>
          {cut.nombre ?? 'Corte sin nombre'}
        </h3>
        <span style={{ ...mutedText, fontSize: '11px' }}>
          {cut.unidad ? `${cut.unidad} · ` : ''}
          {cut.grupo ?? ''}
        </span>
      </div>

      <YesterdayRow ayer={cut.ayer} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <p style={{ ...mutedText, color: 'var(--text-main)', fontWeight: 600 }}>Llegó hoy</p>
        {cut.llegadas.length === 0 && <p style={mutedText}>{NO_ARRIVALS}</p>}
        {cut.llegadas.length > 0 && (
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {cut.llegadas.map((arrival, index) => (
              <SheetArrivalRow
                key={arrival.id ?? `llegada-${index}`}
                arrival={arrival}
                cut={cut}
                canVoid={canVoid}
                busy={busy}
                onVoid={onVoid}
              />
            ))}
          </ul>
        )}
      </div>

      <p style={mutedText}>
        <strong style={{ color: 'var(--text-main)', fontWeight: 600 }}>Pasó a cocina hoy:</strong>{' '}
        {dash(cut.paso_a_cocina)}
      </p>

      {missing && (
        <p style={{ ...mutedText, color: 'var(--warning)', fontWeight: 600 }} role="status">
          Falta anotar este corte.
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <p style={{ ...mutedText, color: 'var(--text-main)', fontWeight: 600 }}>Existencia al cierre</p>
        <div style={{ display: 'flex', gap: '10px' }}>
          {PLACES.map(([label, place]) => (
            <CountField
              key={place}
              cut={cut}
              place={place}
              label={label}
              value={drafts?.[place]?.[cut.inventory_item_id] ?? formatQuantity(cut.existencia?.[place === 'kitchen' ? 'cocina' : 'bodega'])}
              error={errors?.[`${place}:${cut.inventory_item_id}`]}
              busy={busy}
              onChange={onChange}
            />
          ))}
        </div>
      </div>
    </article>
  );
}
