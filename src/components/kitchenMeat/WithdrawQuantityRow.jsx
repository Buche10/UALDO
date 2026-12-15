import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { formatQuantity } from './kitchenMeatHelpers';
import { WITHDRAWAL_MAX_QUANTITY } from '../../services/kitchenMeatClient';
import { inputBase, labelBase, pillButton, disabledButton } from './kitchenMeatStyles';

const STEP_BUTTON = {
  ...pillButton,
  width: 48,
  minWidth: 48,
  padding: 0,
  background: 'var(--surface-soft)',
  color: 'var(--accent)',
  border: '1px solid var(--border-glass)',
};

/** Un corte con su saldo en bodega y botones grandes para usar con guantes. */
export default function WithdrawQuantityRow({ cut, value, error, disabled, showStock = true, onChange }) {
  const id = `withdraw-qty-${cut.inventory_item_id}`;
  const stock = formatQuantity(cut.en_bodega) || '0';
  const changeBy = (delta) => {
    const current = Number(String(value).trim()) || 0;
    const next = Math.max(0, Math.min(WITHDRAWAL_MAX_QUANTITY, current + delta));
    onChange(next === 0 ? '' : String(next));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label htmlFor={id} style={{ ...labelBase, fontWeight: 600 }}>
        {cut.nombre}
        {showStock && (
          <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}> - en bodega: {stock} {cut.unidad ?? ''}</span>
        )}
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          type="button"
          onClick={() => changeBy(-1)}
          disabled={disabled || value === ''}
          aria-label={`Quitar un pedazo de ${cut.nombre}`}
          style={{ ...STEP_BUTTON, ...(disabled || value === '' ? disabledButton : {}) }}
        >
          <Minus size={20} aria-hidden="true" />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          pattern="[0-9]*"
          min="1"
          max={WITHDRAWAL_MAX_QUANTITY}
          step="1"
          value={value}
          placeholder="0"
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          style={{ ...inputBase, width: 72, minWidth: 72, textAlign: 'center', fontSize: '16px' }}
        />
        <button
          type="button"
          onClick={() => changeBy(1)}
          disabled={disabled}
          aria-label={`Sumar un pedazo de ${cut.nombre}`}
          style={{ ...STEP_BUTTON, ...(disabled ? disabledButton : {}) }}
        >
          <Plus size={20} aria-hidden="true" />
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" style={{ ...labelBase, color: 'var(--error)' }}>
          {error}
        </p>
      )}
    </div>
  );
}
