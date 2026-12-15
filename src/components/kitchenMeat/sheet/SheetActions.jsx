import React from 'react';
import { disabledButton, mutedText, pillButton, secondaryButton } from '../kitchenMeatStyles';

const FINISH_LABELS = { kitchen: 'Terminar planilla de cocina', warehouse: 'Terminar planilla de bodega' };
const SAVE_LABELS = { kitchen: 'Guardar existencia de cocina', warehouse: 'Guardar existencia de bodega' };

/**
 * Guardar y terminar de una ubicación, con el aviso de cambios sin guardar.
 * `saving` es `{ place, action }` del envío en curso, o null.
 */
export default function SheetActions({ place, pending, saving, onSave, onFinish }) {
  const label = place === 'kitchen' ? 'cocina' : 'bodega';
  const busy = Boolean(saving);
  const mine = saving?.place === place;

  return (
    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
      <button
        type="button"
        onClick={() => onSave(place)}
        disabled={busy}
        style={{ ...(pending ? pillButton : secondaryButton), ...(busy ? disabledButton : {}) }}
      >
        {mine && saving.action === 'save' ? 'Guardando...' : SAVE_LABELS[place]}
      </button>
      <button
        type="button"
        onClick={() => onFinish(place)}
        disabled={busy}
        style={{ ...secondaryButton, ...(busy ? disabledButton : {}) }}
      >
        {mine && saving.action === 'finish' ? 'Enviando...' : FINISH_LABELS[place]}
      </button>
      {pending && <span style={{ ...mutedText, color: 'var(--warning)' }}>Cambios sin guardar en {label}</span>}
    </div>
  );
}
