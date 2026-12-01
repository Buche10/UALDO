import React, { useState } from 'react';
import { useIngresosHistory } from '../../hooks/useIngresosHistory';
import { isValidIngresoDate } from '../../services/ingresosNormalizers';
import { countText } from './ingresoText';
import IngresoRow from './IngresoRow';
import IngresoDetail from './IngresoDetail';
import StatusPill from './StatusPill';
import { EmptyCard, ErrorAlert, LoadingCard } from './IngresoAlerts';
import { DATE_INPUT, MUTED } from './ingresoStyles';

/** Historial (Brief 63p): los ingresos de un día y el detalle de cada uno. */
export default function HistoryTab({ initialFecha, initialId, today }) {
  const [fecha, setFecha] = useState(isValidIngresoDate(initialFecha) ? initialFecha : today);
  const history = useIngresosHistory({ fecha, initialId });
  const ingresos = history.items;
  const showList = !history.loading && !history.error;

  return (
    <div role="tabpanel" aria-label="Historial" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <p style={{ ...MUTED, fontWeight: 600, color: 'var(--text-main)' }}>
          {history.loading ? 'Cargando...' : countText(ingresos.length, 'ingreso ese día', 'ingresos ese día')}
        </p>
        <label style={{ ...MUTED, display: 'flex', alignItems: 'center', gap: '6px' }}>
          Fecha
          <input
            type="date"
            aria-label="Fecha del historial"
            value={fecha}
            max={today}
            onChange={(event) => {
              if (event.target.value && event.target.value <= today) setFecha(event.target.value);
            }}
            style={DATE_INPUT}
          />
        </label>
      </div>

      {history.loading && <LoadingCard text="Cargando el historial..." />}
      {!history.loading && history.error && <ErrorAlert error={history.error} onRetry={history.load} />}
      {showList && ingresos.length === 0 && <EmptyCard text="No hubo ingresos ese día" />}
      {showList && ingresos.length > 0 && (
        <div role="list" aria-label="Ingresos del día" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {ingresos.map((ingreso) => (
            <IngresoRow
              key={ingreso.id}
              ingreso={ingreso}
              status={<StatusPill status={ingreso.status} />}
              onClick={() => history.openDetail(ingreso.id)}
            />
          ))}
        </div>
      )}

      {history.selectedId !== null && (
        <IngresoDetail
          detail={history.detail}
          loading={history.detailLoading}
          error={history.detailError}
          onClose={history.closeDetail}
        />
      )}
    </div>
  );
}
