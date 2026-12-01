import React, { useState } from 'react';
import { useIngresoList } from '../../hooks/useIngresoList';
import { useIngresoDecisions } from '../../hooks/useIngresoDecisions';
import { sortOldestFirst } from '../../services/ingresosNormalizers';
import IngresoRow from './IngresoRow';
import SelectionBar from './SelectionBar';
import RejectIngresoDialog from './RejectIngresoDialog';
import ConfirmDialog from './ConfirmDialog';
import { EmptyCard, ErrorAlert, LoadingCard, Notice, PendingActions } from './IngresoAlerts';
import { DATE_INPUT, MUTED } from './ingresoStyles';
import { countText } from './ingresoText';

/** Por aprobar (Brief 63p): pendientes, aceptar o rechazar uno o varios. */
export default function PendingIngresosTab({ fecha, onFechaChange, today }) {
  const list = useIngresoList(fecha ? { status: 'pendiente', fecha } : { status: 'pendiente' }, sortOldestFirst);
  const decisions = useIngresoDecisions({ reload: list.load });
  const [rejectTarget, setRejectTarget] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const ingresos = list.items;
  const busy = decisions.busy !== null;
  const selectedItems = ingresos.filter((ingreso) => decisions.selected.includes(ingreso.id));
  const showList = !list.loading && !list.error;

  return (
    <div role="tabpanel" aria-label="Por aprobar" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <p style={{ ...MUTED, fontWeight: 600, color: 'var(--text-main)' }}>
          {list.loading ? 'Cargando...' : countText(ingresos.length, 'ingreso por aprobar', 'ingresos por aprobar')}
        </p>
        <label style={{ ...MUTED, display: 'flex', alignItems: 'center', gap: '6px' }}>
          Fecha
          <input
            type="date"
            aria-label="Fecha de los ingresos por aprobar"
            value={fecha}
            max={today}
            onChange={(event) => onFechaChange(event.target.value && event.target.value <= today ? event.target.value : '')}
            style={DATE_INPUT}
          />
        </label>
      </div>

      <SelectionBar count={selectedItems.length} busy={busy} onAccept={() => setConfirmOpen(true)} onClear={decisions.clear} />
      <ErrorAlert error={decisions.actionError} />
      <Notice text={decisions.notice} />

      {list.loading && <LoadingCard text="Cargando los ingresos por aprobar..." />}
      {!list.loading && list.error && <ErrorAlert error={list.error} onRetry={list.load} />}
      {showList && ingresos.length === 0 && <EmptyCard text="No hay ingresos pendientes" />}
      {showList && ingresos.length > 0 && (
        <div role="list" aria-label="Ingresos por aprobar" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {ingresos.map((ingreso) => (
            <IngresoRow
              key={ingreso.id}
              ingreso={ingreso}
              selectable
              selected={decisions.selected.includes(ingreso.id)}
              onToggle={() => decisions.toggle(ingreso.id)}
              failure={decisions.failures[ingreso.id]}
              actions={(
                <PendingActions
                  busy={busy}
                  onAccept={() => decisions.accept(ingreso.id, ingreso.version)}
                  onReject={() => setRejectTarget(ingreso)}
                />
              )}
            />
          ))}
        </div>
      )}

      {rejectTarget && (
        <RejectIngresoDialog
          ingreso={rejectTarget}
          busy={decisions.busy === String(rejectTarget.id)}
          onConfirm={(ingreso, reason) => {
            setRejectTarget(null);
            decisions.reject(ingreso.id, ingreso.version, reason);
          }}
          onCancel={() => setRejectTarget(null)}
        />
      )}
      {confirmOpen && (
        <ConfirmDialog
          titleId="ingreso-accept-title"
          title="¿Aceptar los ingresos seleccionados?"
          text={`Vas a aceptar ${countText(selectedItems.length, 'ingreso', 'ingresos')}. Se suman al inventario de una vez.`}
          confirmLabel={`Aceptar ${countText(selectedItems.length, 'ingreso', 'ingresos')}`}
          busy={decisions.busy === 'decide'}
          onConfirm={() => {
            setConfirmOpen(false);
            decisions.acceptSelected(selectedItems);
          }}
          onCancel={() => setConfirmOpen(false)}
        />
      )}
    </div>
  );
}
