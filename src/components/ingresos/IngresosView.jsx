import React, { useState } from 'react';
import { ArrowLeft, PackagePlus } from 'lucide-react';
import { can, ABILITIES } from '../../services/permissions';
import { todayDateString } from '../../services/dateStrings';
import { isValidIngresoDate, toPositiveInt } from '../../services/ingresosNormalizers';
import PendingIngresosTab from './PendingIngresosTab';
import HistoryTab from './HistoryTab';
import AnnotateForm from './AnnotateForm';
import MyIngresosTab from './MyIngresosTab';
import { Notice } from './IngresoAlerts';
import { CENTER_CARD, TABS, tabStyle } from './ingresoStyles';

/**
 * Estado que devolvió el motor al guardar. Responde siempre 200: el estado
 * del ingreso va en data.status y, si falta, en meta.status.
 */
export function savedIngresoStatus(res) {
  return res?.data?.data?.status || res?.data?.meta?.status || null;
}

/** Anotar: el formulario y el aviso de lo que quedó pendiente. */
function AnnotateTab({ user }) {
  const [notice, setNotice] = useState(null);
  const handleDone = (res) => {
    if (!res?.ok) return;
    // Solo el motor decide: dice "aceptado" únicamente si el ingreso quedó aceptado.
    setNotice(savedIngresoStatus(res) === 'aceptado' ? 'Anotado y aceptado.' : 'Anotado. Queda pendiente de aprobación.');
  };
  return (
    <div role="tabpanel" aria-label="Anotar" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <Notice text={notice} />
      <AnnotateForm user={user} onDone={handleDone} />
    </div>
  );
}

function Header({ onBack }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver"
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px' }}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
      )}
      <PackagePlus size={22} color="var(--accent)" aria-hidden="true" />
      <div>
        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-main)' }}>Ingresos</h2>
        <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>Lo que llegó y su aprobación</p>
      </div>
    </div>
  );
}

/**
 * Más > Ingresos (Brief 63p). Muestra pestañas según el permiso: quien
 * aprueba ve "Por aprobar" y "Historial"; quien registra, "Anotar" y "Mis ingresos".
 */
export default function IngresosView({ user, initialId, initialFecha, onBack }) {
  const today = todayDateString();
  const canApprove = can(user, ABILITIES.INVENTORY_INGRESOS_APPROVE);
  const canRegister = can(user, ABILITIES.INVENTORY_INGRESOS_REGISTER);
  const idValid = toPositiveInt(initialId);
  const fechaValid = isValidIngresoDate(initialFecha) ? initialFecha : '';
  const tabs = [
    ...(canApprove ? [{ id: 'pendientes', label: 'Por aprobar' }, { id: 'historial', label: 'Historial' }] : []),
    ...(canRegister ? [{ id: 'anotar', label: 'Anotar' }, { id: 'mis', label: 'Mis ingresos' }] : []),
  ];
  const initialTab = canApprove ? (idValid ? 'historial' : 'pendientes') : (canRegister ? 'anotar' : null);
  const [tab, setTab] = useState(initialTab);
  const [fecha, setFecha] = useState(fechaValid);

  if (tabs.length === 0) {
    return (
      <div className="glass-card" style={CENTER_CARD}>
        Solo el dueño, la administración y los jefes de área pueden ver los ingresos.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <Header onBack={onBack} />
      <div role="tablist" aria-label="Vistas de ingresos" style={TABS}>
        {tabs.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={tab === option.id}
            onClick={() => setTab(option.id)}
            style={tabStyle(tab === option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {tab === 'pendientes' && (
        <PendingIngresosTab key={fecha} fecha={fecha} onFechaChange={setFecha} today={today} />
      )}
      {tab === 'historial' && (
        <HistoryTab key={`${fecha}-${idValid || 'hoy'}`} initialFecha={fecha || undefined} initialId={idValid} today={today} />
      )}
      {tab === 'anotar' && <AnnotateTab user={user} />}
      {tab === 'mis' && <MyIngresosTab user={user} />}
    </div>
  );
}
