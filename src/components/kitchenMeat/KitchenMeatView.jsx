import React, { useState } from 'react';
import { CheckCircle2, ClipboardList, Gauge, History } from 'lucide-react';
import { useKitchenMeatBoard } from '../../hooks/useKitchenMeatBoard';
import { useKitchenMeatSheet } from '../../hooks/useKitchenMeatSheet';
import { ABILITIES, can } from '../../services/permissions';
import { errorAlert, successAlert, pillButton, secondaryButton, mutedText } from './kitchenMeatStyles';
import KitchenMeatHeader from './KitchenMeatHeader';
import KitchenMeatNotices from './KitchenMeatNotices';
import KitchenMeatTable from './KitchenMeatTable';
import KitchenMeatHistory from './KitchenMeatHistory';
import KitchenMeatSheet from './sheet/KitchenMeatSheet';
import { LEAVE_TAB_MESSAGE } from './sheet/kitchenSheetHelpers';

const TABS = [
  ['planilla', 'Planilla', ClipboardList],
  ['control', 'Control', Gauge],
  ['historial', 'Historial', History],
];

/**
 * Pestaña Carnes (Brief 71p).
 * La cocina ve solo la Planilla del día y trabaja a ciegas. Dueña y administración
 * conservan Control e Historial, que son las cifras que calcula Ualdo.
 */
export default function KitchenMeatView({ user, initialDate = null }) {
  const canFill = can(user, ABILITIES.MEAT_SHEET_FILL);
  const canExpect = can(user, ABILITIES.MEAT_KITCHEN_EXPECTED);
  const allowed = canFill || canExpect;
  const fromNotice = typeof initialDate === 'string' && initialDate !== '';
  const [tab, setTab] = useState(() => initialTab(canFill, canExpect, fromNotice));
  const [notice, setNotice] = useState(null);
  const [sheetPending, setSheetPending] = useState(false);

  // Cada vista pide lo suyo solo cuando está abierta: la cocina nunca llama a la
  // tabla ni al historial, porque no los ve.
  const sheet = useKitchenMeatSheet({ enabled: allowed && canFill && tab === 'planilla' });
  const board = useKitchenMeatBoard({
    initialDate,
    enabled: allowed && canExpect && tab !== 'planilla',
  });

  if (!allowed) {
    return (
      <section style={{ ...errorAlert, background: 'var(--bg-card)', borderColor: 'var(--border-glass)' }}>
        No tienes permiso para ver las carnes de cocina.
      </section>
    );
  }

  const visibleTabs = TABS.filter(([id]) => (id === 'planilla' ? canFill : canExpect));
  const cortes = board.data?.cortes ?? [];

  // Salir de la planilla descarta la existencia escrita: se pide confirmación.
  const handleTabChange = (next) => {
    if (next !== tab && tab === 'planilla' && sheetPending && !window.confirm(LEAVE_TAB_MESSAGE)) return;
    setTab(next);
  };

  return (
    <section aria-label="Carnes de cocina" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div role="tablist" aria-label="Vistas de carnes" style={{ display: 'flex', gap: '8px' }}>
        {visibleTabs.map(([id, label, TabIcon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => handleTabChange(id)}
            style={tab === id ? pillButton : secondaryButton}
          >
            <TabIcon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div role="status" aria-live="polite" style={{ ...successAlert, display: 'flex', gap: '8px', alignItems: 'center' }}>
          <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--success)' }} />
          <span>{notice}</span>
        </div>
      )}

      {tab === 'planilla' && canFill && (
        <KitchenMeatSheet model={sheet} user={user} onNotice={setNotice} onPendingChange={setSheetPending} />
      )}

      {tab === 'control' && canExpect && (
        <>
          <KitchenMeatHeader
            date={board.date}
            today={board.today}
            loading={board.loading}
            onDateChange={board.setDate}
            onRefresh={() => board.reload(board.date)}
          />
          <KitchenMeatNotices data={board.data} />
          {board.error && <RetryError message={board.error} onRetry={() => board.reload(board.date)} />}
          {board.loading && <p style={mutedText}>Cargando las carnes de cocina...</p>}
          {!board.loading && !board.error && board.data && <KitchenMeatTable cuts={cortes} />}
        </>
      )}

      {tab === 'historial' && canExpect && <KitchenMeatHistory date={board.date} cuts={cortes} />}
    </section>
  );
}

/** Pestaña inicial: la que abre un aviso, o la planilla. */
function initialTab(canFill, canExpect, fromNotice) {
  if (fromNotice && canExpect) return 'control';
  if (canFill) return 'planilla';
  return canExpect ? 'control' : 'planilla';
}

/** Error del motor con su botón de reintentar. */
function RetryError({ message, onRetry }) {
  return (
    <div role="alert" style={{ ...errorAlert, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
      <span>{message}</span>
      <button type="button" onClick={onRetry} style={{ ...secondaryButton, minHeight: 44 }}>
        Reintentar
      </button>
    </div>
  );
}
