import React, { useState } from 'react';
import { CheckCircle2, History, PackagePlus } from 'lucide-react';
import { useKitchenMeatBoard } from '../../hooks/useKitchenMeatBoard';
import { ABILITIES, can } from '../../services/permissions';
import { errorAlert, successAlert, pillButton, secondaryButton, mutedText } from './kitchenMeatStyles';
import KitchenMeatHeader from './KitchenMeatHeader';
import KitchenMeatNotices from './KitchenMeatNotices';
import KitchenMeatTable from './KitchenMeatTable';
import KitchenMeatHistory from './KitchenMeatHistory';
import KitchenMeatWithdrawDialog from './KitchenMeatWithdrawDialog';

const TABS = [
  ['tabla', 'Tabla'],
  ['historial', 'Historial'],
];

/** Pestaña Carnes: tabla del día, retiro de bodega en un paso e historial (Brief 67p). */
export default function KitchenMeatView({ user, initialDate = null }) {
  const allowed = can(user, ABILITIES.MEAT_KITCHEN_VIEW);
  const board = useKitchenMeatBoard({ initialDate, enabled: allowed });
  const [tab, setTab] = useState('tabla');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  const canWithdraw = can(user, ABILITIES.MEAT_KITCHEN_WITHDRAW);
  const cortes = board.data?.cortes ?? [];

  const handleWithdrawn = (message) => {
    setDialogOpen(false);
    setNotice(message);
    board.reload(board.date);
  };

  if (!allowed) {
    return (
      <section style={{ ...errorAlert, background: 'var(--bg-card)', borderColor: 'var(--border-glass)' }}>
        No tienes permiso para ver las carnes de cocina.
      </section>
    );
  }

  return (
    <section aria-label="Carnes de cocina" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <KitchenMeatHeader
        date={board.date}
        today={board.today}
        loading={board.loading}
        onDateChange={board.setDate}
        onRefresh={() => board.reload(board.date)}
      />

      <KitchenMeatNotices data={board.data} />

      {notice && (
        <div role="status" style={{ ...successAlert, display: 'flex', gap: '8px', alignItems: 'center' }}>
          <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--success)' }} />
          <span>{notice}</span>
        </div>
      )}

      {board.error && (
        <div role="alert" style={{ ...errorAlert, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <span>{board.error}</span>
          <button type="button" onClick={() => board.reload(board.date)} style={{ ...secondaryButton, minHeight: 44 }}>
            Reintentar
          </button>
        </div>
      )}

      {canWithdraw && (
        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          disabled={!board.loading && !board.error && cortes.length === 0}
          style={pillButton}
        >
          <PackagePlus size={18} aria-hidden="true" />
          Sacar de bodega
        </button>
      )}

      <div role="tablist" aria-label="Vistas de carnes" style={{ display: 'flex', gap: '8px' }}>
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            style={tab === id ? pillButton : secondaryButton}
          >
            {id === 'historial' && <History size={16} aria-hidden="true" />}
            {label}
          </button>
        ))}
      </div>

      {tab === 'tabla' && (
        <>
          {board.loading && <p style={mutedText}>Cargando las carnes de cocina...</p>}
          {!board.loading && !board.error && board.data && <KitchenMeatTable cuts={cortes} />}
        </>
      )}

      {tab === 'historial' && <KitchenMeatHistory date={board.date} cuts={cortes} />}

      {dialogOpen && (
        <KitchenMeatWithdrawDialog
          cuts={cortes}
          onClose={() => setDialogOpen(false)}
          onSuccess={handleWithdrawn}
        />
      )}
    </section>
  );
}
