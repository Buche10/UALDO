import React from 'react';
import { X } from 'lucide-react';
import { annotatorText, areaText, eventMoment, eventText, formatShortDate, origenLabel, quantityText, runfoodText } from './ingresoText';
import { CLOSE_BUTTON, MUTED, TITLE } from './ingresoStyles';
import { ErrorAlert, SoftButton } from './IngresoAlerts';
import StatusPill from './StatusPill';

function Header({ ingreso, onClose }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
      <div>
        <h3 style={TITLE}>{ingreso.insumo?.nombre || 'Sin insumo'}</h3>
        <p style={{ ...MUTED, margin: '2px 0 0 0' }}>{quantityText(ingreso)}</p>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <StatusPill status={ingreso.status} />
        <button type="button" onClick={onClose} aria-label="Cerrar detalle" style={CLOSE_BUTTON}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Facts({ ingreso }) {
  const rejected = ingreso.status === 'rechazado' && ingreso.motivo_rechazo;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <p style={MUTED}>
        {[areaText(ingreso.area), origenLabel(ingreso.origen), ingreso.proveedor].filter(Boolean).join(' · ')}
      </p>
      <p style={MUTED}>{`Anotado por ${annotatorText(ingreso)}`}</p>
      {ingreso.nota && <p style={MUTED}>{`Nota: ${ingreso.nota}`}</p>}
      {rejected && <p style={{ ...MUTED, color: 'var(--error)' }}>{`Motivo del rechazo: ${rejected}`}</p>}
      {ingreso.decidido_por && (
        <p style={MUTED}>{`Decidido por ${ingreso.decidido_por.nombre || 'sin nombre'} el ${formatShortDate(ingreso.decidido_el)}`}</p>
      )}
    </div>
  );
}

function EventList({ eventos }) {
  const lines = (Array.isArray(eventos) ? eventos : []).map((event, index) => ({ key: index, text: eventText(event), moment: eventMoment(event) }));
  return (
    <div>
      <h4 style={{ ...MUTED, fontWeight: 600, color: 'var(--text-main)', margin: '4px 0 6px 0' }}>Qué ha pasado</h4>
      {lines.length === 0 && <p style={MUTED}>Sin eventos todavía.</p>}
      {lines.length > 0 && (
        <ol style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {lines.filter((line) => line.text).map((line) => (
            <li key={line.key} style={{ fontSize: '12px', color: 'var(--text-main)' }}>
              {line.text}
              {line.moment && <span style={MUTED}> · {line.moment}</span>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Detalle de un ingreso con sus eventos en orden y su estado en RunFood. */
export default function IngresoDetail({ detail, loading, error, onClose }) {
  const runfood = runfoodText(detail);
  return (
    <section aria-label="Detalle del ingreso" className="glass-card" style={{ padding: '16px', borderRadius: '16px', border: '1px solid var(--border-glass)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {loading && <p style={MUTED}>Cargando el ingreso...</p>}
      {error && <ErrorAlert error={error} />}
      {!loading && !error && !detail && <p style={MUTED}>No se pudo cargar el ingreso.</p>}
      {detail && (
        <>
          <Header ingreso={detail} onClose={onClose} />
          <Facts ingreso={detail} />
          <EventList eventos={detail.eventos} />
          {runfood && (
            <p style={{ ...MUTED, padding: '8px 12px', borderRadius: '10px', background: 'var(--chip-bg)', border: '1px solid var(--border-glass)' }}>
              RunFood: <span>{runfood}</span>
            </p>
          )}
        </>
      )}
      <div><SoftButton onClick={onClose}>Cerrar</SoftButton></div>
    </section>
  );
}
