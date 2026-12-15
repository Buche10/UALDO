import React from 'react';
import { Ban } from 'lucide-react';
import { arrivalDetails, portionWord } from './kitchenSheetHelpers';
import { formatQuantity } from '../kitchenMeatHelpers';
import { mutedText, secondaryButton, disabledButton } from '../kitchenMeatStyles';

const ROW = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  flexWrap: 'wrap',
};

/** Una llegada de la planilla: hora, porciones, peso, merma y quién la anotó. */
export default function SheetArrivalRow({ arrival, cut, canVoid, busy, onVoid }) {
  const details = arrivalDetails(arrival, cut);
  const who = arrival.registrado_por ? ` · ${arrival.registrado_por}` : '';
  const label = `Anular llegada de ${formatQuantity(arrival.portions)} ${portionWord(cut)} de ${cut?.nombre ?? 'corte'}`;

  return (
    <li style={ROW}>
      <span
        style={{
          ...mutedText,
          color: arrival.anulada ? 'var(--text-subtle)' : 'var(--text-main)',
          textDecoration: arrival.anulada ? 'line-through' : 'none',
          fontWeight: 500,
        }}
      >
        {arrival.hora ? `${arrival.hora} · ` : ''}
        {details.join(' · ')}
        {who}
        {arrival.note ? ` · ${arrival.note}` : ''}
        {arrival.anulada ? ' · Anulada' : ''}
      </span>

      {!arrival.anulada && canVoid && (
        <button
          type="button"
          onClick={() => onVoid(arrival)}
          disabled={busy}
          aria-label={label}
          style={{ ...secondaryButton, minHeight: 44, padding: '8px 14px', fontSize: '12px', ...(busy ? disabledButton : {}) }}
        >
          <Ban size={14} aria-hidden="true" />
          Anular
        </button>
      )}
    </li>
  );
}
