import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { createKitchenMeatWithdrawal, normalizeValidationErrors, WITHDRAWAL_NOTE_MAX_LENGTH } from '../../services/kitchenMeatClient';
import { generateClientUuid } from '../../hooks/useCashMovementSubmit';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { attachLineErrors, formatWithdrawalNotice, validateWithdrawalQuantities } from './kitchenMeatHelpers';
import { errorAlert, inputBase, labelBase, pillButton, secondaryButton, disabledButton } from './kitchenMeatStyles';
import WithdrawQuantityRow from './WithdrawQuantityRow';

const OFFLINE_MESSAGE = 'Necesitas conexión para registrar el retiro.';
const FALLBACK_ERROR = 'No se pudo registrar el retiro. Vuelve a intentarlo.';
// Por encima de la barra inferior (.bottom-nav usa z-index 100).
export const WITHDRAW_DIALOG_Z_INDEX = 200;

/**
 * Sacar carne de bodega en un solo paso, sin confirmación (Brief 67p).
 * El client_uuid se genera una sola vez por diálogo abierto: un doble toque o
 * un reintento con lo mismo no duplica el retiro.
 *
 * `showStock` es false en la planilla del Brief 71p: la cocina no ve el saldo de
 * bodega ni se limita por él, y si no alcanza responde el motor por línea.
 */
export default function KitchenMeatWithdrawDialog({ cuts, showStock = true, onClose, onSuccess }) {
  const online = useOnlineStatus();
  const [quantities, setQuantities] = useState({});
  const [note, setNote] = useState('');
  const [localErrors, setLocalErrors] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [generalError, setGeneralError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const clientUuidRef = useRef(generateClientUuid());

  const hasQuantity = Object.values(quantities).some((value) => Number(String(value).trim()) > 0);
  const lastSentRef = useRef([]);

  const changeQuantity = (itemId, value) => {
    setQuantities((prev) => ({ ...prev, [itemId]: value }));
    setLocalErrors((prev) => ({ ...prev, [itemId]: undefined }));
    setServerErrors((prev) => ({ ...prev, [itemId]: undefined }));
    setGeneralError(null);
  };

  const handleFailure = (res) => {
    if (res.status === 422) {
      const lineErrors = normalizeValidationErrors(res.data);
      const { byItem, general } = attachLineErrors(lineErrors, lastSentRef.current);
      setServerErrors(Object.fromEntries(byItem));
      setGeneralError(general[0] ?? (byItem.size === 0 ? res.error : null));
      return;
    }
    setGeneralError(res.error || FALLBACK_ERROR);
  };

  const handleRegister = async () => {
    if (submitting) return;
    const { lines, errors } = validateWithdrawalQuantities(quantities, cuts);
    setLocalErrors(errors);
    if (Object.keys(errors).length > 0 || lines.length === 0) return;

    setSubmitting(true);
    lastSentRef.current = lines;
    const res = await createKitchenMeatWithdrawal({ clientUuid: clientUuidRef.current, note, lines });
    setSubmitting(false);

    if (!res.ok) {
      handleFailure(res);
      return;
    }
    onSuccess(formatWithdrawalNotice(lines, cuts));
  };

  const canRegister = online && hasQuantity && !submitting;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kitchen-meat-withdraw-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: WITHDRAW_DIALOG_Z_INDEX,
        background: 'var(--overlay)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="glass-card"
        style={{
          width: '100%',
          maxWidth: '480px',
          maxHeight: 'calc(100dvh - 32px)',
          overflowY: 'auto',
          padding: '20px 20px 0',
          borderRadius: '20px 20px 16px 16px',
          boxShadow: 'var(--shadow-dialog)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 id="kitchen-meat-withdraw-title" style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--text-main)' }}>
            Sacar de bodega
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Cerrar"
            style={{ ...secondaryButton, width: 44, minWidth: 44, padding: 0 }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Se descuenta de bodega y pasa a cocina al instante. El dueño recibe un aviso.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {cuts.map((cut) => (
            <WithdrawQuantityRow
              key={cut.inventory_item_id}
              cut={cut}
              value={quantities[cut.inventory_item_id] ?? ''}
              error={localErrors[cut.inventory_item_id] ?? serverErrors[cut.inventory_item_id]?.[0]}
              disabled={submitting}
              showStock={showStock}
              onChange={(value) => changeQuantity(cut.inventory_item_id, value)}
            />
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <label htmlFor="kitchen-meat-withdraw-note" style={labelBase}>
            Nota (opcional, hasta {WITHDRAWAL_NOTE_MAX_LENGTH} caracteres)
          </label>
          <textarea
            id="kitchen-meat-withdraw-note"
            rows={2}
            maxLength={WITHDRAWAL_NOTE_MAX_LENGTH}
            value={note}
            disabled={submitting}
            placeholder="Por ejemplo: para el servicio del mediodía"
            onChange={(event) => setNote(event.target.value)}
            style={{ ...inputBase, resize: 'vertical', fontSize: '13px' }}
          />
        </div>

        {!online && <p role="alert" style={errorAlert}>{OFFLINE_MESSAGE}</p>}
        {generalError && <p role="alert" style={errorAlert}>{generalError}</p>}

        <div
          style={{
            position: 'sticky',
            bottom: 0,
            margin: '0 -20px',
            padding: '12px 20px calc(var(--safe-bottom, 0px) + 20px)',
            background: 'var(--bg-card)',
            borderTop: '1px solid var(--border-glass)',
          }}
        >
          <button
            type="button"
            onClick={handleRegister}
            disabled={!canRegister}
            style={{ ...pillButton, width: '100%', ...(!canRegister ? disabledButton : {}) }}
          >
            {submitting ? 'Registrando...' : 'Registrar'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
