import React, { useRef, useState } from 'react';
import { normalizeValidationErrors } from '../../../services/kitchenMeatClient';
import {
  createKitchenMeatArrival,
  SHEET_ARRIVAL_MAX_KG,
  SHEET_ARRIVAL_MAX_PORTIONS,
  SHEET_NOTE_MAX_LENGTH,
} from '../../../services/kitchenMeatSheetClient';
import { generateClientUuid } from '../../../hooks/useCashMovementSubmit';
import { useOnlineStatus } from '../../../hooks/useOnlineStatus';
import { arrivalNotice, gramsHint, integerOnlyCut, isWeightCut } from './kitchenSheetHelpers';
import { disabledButton, errorAlert, inputBase, labelBase, mutedText, pillButton } from '../kitchenMeatStyles';
import SheetDialog from './SheetDialog';

const FALLBACK_ERROR = 'No se pudo registrar la llegada. Vuelve a intentarlo.';
const INTEGER_REGEX = /^\d+$/;
const DECIMAL_REGEX = /^\d{1,7}(\.\d{1,3})?$/;

/** Mensajes neutros, que suenan bien con cualquier nombre de campo. */
const numberError = (raw, { integer, max, min, label, allowZero = false }) => {
  const value = String(raw ?? '').trim().replace(',', '.');
  if (value === '') return `${label}: escribe el número.`;
  if (!(integer ? INTEGER_REGEX : DECIMAL_REGEX).test(value)) {
    return `${label}: ${integer ? 'solo números enteros' : 'hasta 3 decimales'}.`;
  }
  const number = Number(value);
  if (number < 0 || (number === 0 && !allowZero)) return `${label}: debe ser mayor que cero.`;
  if (number < min || number > max) return `${label}: el tope es ${max}.`;
  return null;
};

/** Validación local de la llegada. El motor decide al final, en español. */
export function validateArrival(form, cut) {
  const errors = {};
  if (!cut) errors.inventory_item_id = 'Elige el corte que llegó.';

  const portionsMessage = numberError(form.portions, {
    integer: integerOnlyCut(cut),
    min: 1,
    max: SHEET_ARRIVAL_MAX_PORTIONS,
    label: isWeightCut(cut) ? 'Los kg' : 'Las porciones',
  });
  if (portionsMessage) errors.portions = portionsMessage;

  const optional = (raw, label, allowZero = false) => {
    if (String(raw ?? '').trim() === '') return null;
    return numberError(raw, { integer: false, min: 0, max: SHEET_ARRIVAL_MAX_KG, label, allowZero });
  };
  const weight = optional(form.weightKg, 'El peso');
  if (weight) errors.weight_kg = weight;

  const waste = optional(form.wasteKg, 'La merma', true);
  if (waste) errors.waste_kg = waste;

  if (String(form.note ?? '').trim().length > SHEET_NOTE_MAX_LENGTH) {
    errors.note = `La nota no puede tener más de ${SHEET_NOTE_MAX_LENGTH} caracteres.`;
  }
  return errors;
}

const emptyForm = { portions: '', weightKg: '', wasteKg: '', note: '' };

/**
 * Registrar una llegada de carne a bodega (Brief 71p, sección 4).
 * Un `client_uuid` por intento: si se reintenta el mismo envío no se duplica.
 */
export default function ArrivalDialog({ cortes, onClose, onSuccess }) {
  const online = useOnlineStatus();
  const [itemId, setItemId] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [generalError, setGeneralError] = useState(null);
  const [busy, setBusy] = useState(false);
  const uuidRef = useRef(generateClientUuid());

  const cut = cortes.find((row) => String(row.inventory_item_id) === itemId) ?? null;

  const change = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setGeneralError(null);
    uuidRef.current = generateClientUuid();
  };

  const handleRegister = async () => {
    if (busy) return;
    const local = validateArrival(form, cut);
    if (Object.keys(local).length > 0) {
      setErrors(local);
      return;
    }

    setBusy(true);
    setErrors({});
    setGeneralError(null);
    let res;
    try {
      res = await createKitchenMeatArrival({
        clientUuid: uuidRef.current,
        inventoryItemId: cut.inventory_item_id,
        portions: form.portions,
        weightKg: form.weightKg,
        wasteKg: form.wasteKg,
        note: form.note,
      });
    } catch (error) {
      setGeneralError(error?.message || FALLBACK_ERROR);
      return;
    } finally {
      setBusy(false);
    }

    if (!res.ok) {
      const mapped = Object.fromEntries(
        normalizeValidationErrors(res.data).map(({ campo, mensajes }) => [campo, mensajes[0]]),
      );
      const known = mapped.inventory_item_id ?? mapped.portions ?? mapped.weight_kg ?? mapped.waste_kg ?? mapped.note;
      setErrors(mapped);
      setGeneralError(known ? null : (res.error ?? FALLBACK_ERROR));
      return;
    }

    onSuccess(arrivalNotice({ portions: res.data.portions, cut }));
  };

  const canSend = online && !busy;
  const hint = gramsHint(cut, form);

  return (
    <SheetDialog
      title="Llegó carne"
      titleId="sheet-arrival-title"
      onClose={onClose}
      busy={busy}
      footer={(
        <button
          type="button"
          onClick={handleRegister}
          disabled={!canSend}
          style={{ ...pillButton, width: '100%', ...(canSend ? {} : disabledButton) }}
        >
          {busy ? 'Registrando...' : 'Registrar llegada'}
        </button>
      )}
    >
      <p style={mutedText}>Las porciones entran a bodega al instante y la dueña recibe un aviso.</p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label htmlFor="arrival-cut" style={labelBase}>Corte</label>
        <select
          id="arrival-cut"
          value={itemId}
          disabled={busy}
          aria-invalid={Boolean(errors.inventory_item_id)}
          onChange={(event) => {
            setItemId(event.target.value);
            setErrors({});
            uuidRef.current = generateClientUuid();
          }}
          style={inputBase}
        >
          <option value="">Elige un corte</option>
          {groupedOptions(cortes)}
        </select>
        {errors.inventory_item_id && <FieldError text={errors.inventory_item_id} />}
      </div>

      <Field
        id="arrival-portions"
        label={isWeightCut(cut) ? 'Cuántos kg' : 'Cuántas porciones salieron'}
        value={form.portions}
        error={errors.portions}
        busy={busy}
        onChange={change('portions')}
        hint={hint}
      />
      <Field
        id="arrival-weight"
        label="Peso en kg (opcional)"
        value={form.weightKg}
        error={errors.weight_kg}
        busy={busy}
        help="Peso de la carne limpia que se porcionó"
        onChange={change('weightKg')}
      />
      <Field
        id="arrival-waste"
        label={`Merma en kg (opcional, hasta ${SHEET_ARRIVAL_MAX_KG})`}
        value={form.wasteKg}
        error={errors.waste_kg}
        busy={busy}
        onChange={change('wasteKg')}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label htmlFor="arrival-note" style={labelBase}>
          Nota (opcional, hasta {SHEET_NOTE_MAX_LENGTH} caracteres)
        </label>
        <textarea
          id="arrival-note"
          rows={2}
          maxLength={SHEET_NOTE_MAX_LENGTH}
          value={form.note}
          disabled={busy}
          placeholder="Por ejemplo: vino con hueso"
          onChange={change('note')}
          style={{ ...inputBase, resize: 'vertical', fontSize: '13px' }}
        />
        {errors.note && <FieldError text={errors.note} />}
      </div>

      {!online && <p role="alert" style={errorAlert}>Necesitas conexión para registrar la llegada.</p>}
      {generalError && <p role="alert" style={errorAlert}>{generalError}</p>}
    </SheetDialog>
  );
}

/** Opciones del selector, agrupadas por el grupo de la planilla. */
function groupedOptions(cortes) {
  const groups = [];
  const index = new Map();
  cortes.forEach((row) => {
    const name = row.grupo ?? 'OTROS';
    if (!index.has(name)) {
      index.set(name, groups.length);
      groups.push({ grupo: name, rows: [] });
    }
    groups[index.get(name)].rows.push(row);
  });

  return groups.map((group) => (
    <optgroup key={group.grupo} label={group.grupo}>
      {group.rows.map((row) => (
        <option key={row.inventory_item_id} value={row.inventory_item_id}>{row.nombre}</option>
      ))}
    </optgroup>
  ));
}

function FieldError({ text }) {
  return <p role="alert" style={{ ...labelBase, color: 'var(--error)' }}>{text}</p>;
}

/** Campo numérico grande, con ayuda y mensaje de error en vivo. */
function Field({ id, label, value, error, busy, help, hint, onChange }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label htmlFor={id} style={labelBase}>{label}</label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={value}
        disabled={busy}
        placeholder="0"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={onChange}
        style={inputBase}
      />
      {help && <p style={{ ...mutedText, fontSize: '11px' }}>{help}</p>}
      {hint && <p role="status" aria-live="polite" style={{ ...mutedText, color: 'var(--accent)' }}>{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" style={{ ...labelBase, color: 'var(--error)' }}>{error}</p>}
    </div>
  );
}
