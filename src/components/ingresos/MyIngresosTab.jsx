import React, { useState } from 'react';
import { useMyIngresos } from '../../hooks/useMyIngresos';
import { countText } from './ingresoText';
import AnnotateForm from './AnnotateForm';
import ConfirmDialog from './ConfirmDialog';
import IngresoRow from './IngresoRow';
import StatusPill from './StatusPill';
import { EmptyCard, ErrorAlert, LoadingCard, Notice, SoftButton } from './IngresoAlerts';
import { MUTED } from './ingresoStyles';

function RejectedActions({ ingreso, busy, onCorrect, onAnnul }) {
  return (
    <>
      <SoftButton disabled={busy} onClick={() => onCorrect(ingreso)}>Corregir</SoftButton>
      <SoftButton disabled={busy} onClick={() => onAnnul(ingreso)}>Anular</SoftButton>
    </>
  );
}

/** Mis ingresos (Brief 63p): lo que anoté, con corregir y anular los rechazados. */
export default function MyIngresosTab({ user }) {
  const [onlyToday, setOnlyToday] = useState(true);
  const my = useMyIngresos({ onlyToday });
  const busy = my.busy !== null;
  const showList = !my.loading && !my.error;

  return (
    <div role="tabpanel" aria-label="Mis ingresos" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <p style={{ ...MUTED, fontWeight: 600, color: 'var(--text-main)' }}>
          {my.loading ? 'Cargando...' : countText(my.items.length, 'ingreso tuyo', 'ingresos tuyos')}
        </p>
        <label style={{ ...MUTED, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <input
            type="checkbox"
            checked={onlyToday}
            onChange={(event) => setOnlyToday(event.target.checked)}
            style={{ accentColor: 'var(--accent)' }}
          />
          Solo los de hoy
        </label>
      </div>

      <ErrorAlert error={my.actionError} />
      <Notice text={my.notice} />

      {my.correcting && (
        <AnnotateForm user={user} ingreso={my.correcting} onDone={my.handleCorrected} onCancel={my.cancelCorrect} />
      )}

      {my.loading && <LoadingCard text="Cargando tus ingresos..." />}
      {!my.loading && my.error && <ErrorAlert error={my.error} onRetry={my.load} />}
      {showList && my.items.length === 0 && <EmptyCard text={onlyToday ? 'No anotaste ingresos hoy' : 'No anotaste ingresos'} />}
      {showList && my.items.length > 0 && (
        <div role="list" aria-label="Mis ingresos del día" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {my.items.map((ingreso) => (
            <IngresoRow
              key={ingreso.id}
              ingreso={ingreso}
              status={<StatusPill status={ingreso.status} />}
              failure={ingreso.status === 'rechazado' ? `Motivo del rechazo: ${ingreso.motivo_rechazo || 'sin motivo'}` : null}
              actions={ingreso.status === 'rechazado' && (
                <RejectedActions ingreso={ingreso} busy={busy} onCorrect={my.startCorrect} onAnnul={my.setAnnulTarget} />
              )}
            />
          ))}
        </div>
      )}

      {my.annulTarget && (
        <ConfirmDialog
          titleId="ingreso-annul-title"
          title="¿Anular el ingreso?"
          text={`${my.annulTarget.insumo?.nombre || 'El ingreso'} deja de contar. Esto no se deshace.`}
          confirmLabel="Anular"
          busy={my.busy === 'annul'}
          onConfirm={() => my.annul(my.annulTarget)}
          onCancel={() => my.setAnnulTarget(null)}
        />
      )}
    </div>
  );
}
