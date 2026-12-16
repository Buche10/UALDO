import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, ShieldAlert, Calendar, User } from 'lucide-react';
import { getUser } from '../../../services/auth';
import { can, ABILITIES } from '../../../services/permissions';
import { getDeclaration, normalizeOutflows } from '../../../services/cashCloseClient';
import CashCloseNotReady from './CashCloseNotReady';
import CashDeclarationForm from './CashDeclarationForm';
import CashDeclarationSummary from './CashDeclarationSummary';
import CashOutflowsSection from './CashOutflowsSection';
import PettyCashPanel from './PettyCashPanel';
import WaitingRunfoodCard from './WaitingRunfoodCard';
import DeclarationNotice from './DeclarationNotice';
import { getDeclarationBadge } from './declarationHelpers';

export default function CashDeclarationView({ onBack, fechaInicial = null }) {
  const [currentUser] = useState(() => getUser());
  const canRegister = can(currentUser, ABILITIES.CASH_REGISTER);
  const [selectedDate, setSelectedDate] = useState(() => (fechaInicial === 'ayer' ? 'ayer' : 'hoy'));
  const [declaration, setDeclaration] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notReady, setNotReady] = useState(false);
  const [error, setError] = useState(null);
  const [resultMessage, setResultMessage] = useState(null);
  const [editingWaitingCount, setEditingWaitingCount] = useState(false);

  const fetchDeclaration = useCallback(async (fechaToLoad) => {
    if (!canRegister) return;
    setLoading(true);
    setError(null);
    setNotReady(false);

    const res = await getDeclaration(fechaToLoad);
    setLoading(false);

    if (res.ok) {
      setDeclaration(res.data?.data || res.data);
    } else if (res.notReady) {
      setDeclaration(null);
      setNotReady(true);
    } else {
      setError(res.error || 'No se pudo cargar la información del cierre.');
    }
  }, [canRegister]);

  useEffect(() => {
    if (canRegister) {
      fetchDeclaration(selectedDate);
    }
  }, [canRegister, selectedDate, fetchDeclaration]);

  const handleDateChange = (newDate) => {
    setSelectedDate(newDate);
    setResultMessage(null);
    setEditingWaitingCount(false);
  };

  const handleSuccess = (msg) => {
    setResultMessage(msg);
    setEditingWaitingCount(false);
    fetchDeclaration(selectedDate);
  };

  if (!canRegister) {
    return (
      <div className="glass-card" style={{ padding: '24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
        <ShieldAlert size={32} color="var(--warning)" />
        <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>Acceso Restringido</h4>
        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
          Esta sección le corresponde al jefe de salón.
        </p>
        {onBack && (
          <button type="button" onClick={onBack} className="btn-secondary" style={{ marginTop: '8px', padding: '8px 16px', borderRadius: '9999px', fontSize: '12px' }}>
            Volver
          </button>
        )}
      </div>
    );
  }

  const estado = declaration?.estado || 'borrador';
  const runfoodRecibido = declaration?.runfood_recibido !== false;
  const waitingRunfood = Boolean(declaration) && !runfoodRecibido && estado === 'borrador';
  const alreadyDeclaredWaiting = waitingRunfood && declaration?.declared_by !== null && declaration?.declared_by !== undefined;
  const badge = (notReady || waitingRunfood) ? getDeclarationBadge('esperando_runfood') : getDeclarationBadge(estado);
  const isClosedOrReview = estado === 'cerrado' || estado === 'revision';
  const declaredBy = typeof declaration?.declared_by === 'object' ? declaration.declared_by?.name : declaration?.declared_by;
  const mediosList = Array.isArray(declaration?.medios) ? declaration.medios : [];
  const salidasList = normalizeOutflows(declaration?.salidas);
  const fechaVista = declaration?.fecha || selectedDate;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {onBack && (
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button
            type="button"
            onClick={onBack}
            style={{ background: 'transparent', border: 'none', color: 'var(--accent)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
          >
            <ArrowLeft size={16} />
            <span>Volver a módulos</span>
          </button>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-main)' }}>Mi cierre de caja</h3>
          <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
            Declaración de efectivo y medios de pago
          </p>
        </div>

        <div style={{ display: 'flex', gap: '4px', background: 'var(--surface-soft)', padding: '3px', borderRadius: '9999px', border: '1px solid var(--border-glass)' }}>
          {['hoy', 'ayer'].map((opcion) => (
            <button
              key={opcion}
              type="button"
              onClick={() => handleDateChange(opcion)}
              style={{
                padding: '6px 14px',
                borderRadius: '9999px',
                border: 'none',
                background: selectedDate === opcion ? 'var(--accent)' : 'transparent',
                color: selectedDate === opcion ? 'var(--bg-dark)' : 'var(--text-muted)',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {opcion === 'hoy' ? 'Hoy' : 'Ayer'}
            </button>
          ))}
        </div>
      </div>

      <div className="glass-card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Calendar size={14} color="var(--accent)" />
          <span style={{ fontSize: '13px', fontWeight: 600 }}>{fechaVista}</span>
          <span style={{ padding: '3px 10px', borderRadius: '9999px', fontSize: '11px', fontWeight: 600, ...badge.style }}>
            {badge.label}
          </span>
        </div>

        {declaredBy && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
            <User size={13} />
            <span>Declarado por: <strong style={{ color: 'var(--text-main)' }}>{declaredBy}</strong></span>
          </div>
        )}
      </div>

      {/* Caja chica no depende de RunFood: va arriba y siempre visible (Brief 74p). */}
      <PettyCashPanel fecha={selectedDate} isClosed={isClosedOrReview} />

      {resultMessage && (
        <DeclarationNotice tone={estado === 'cerrado' ? 'success' : 'warning'} role="status">{resultMessage}</DeclarationNotice>
      )}

      {error && <DeclarationNotice>{error}</DeclarationNotice>}

      {notReady && !loading ? (
        <CashCloseNotReady onRetry={() => fetchDeclaration(selectedDate)} />
      ) : loading ? (
        <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--text-muted)', fontSize: '13px' }}>
          Cargando cierre de caja...
        </div>
      ) : isClosedOrReview ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <CashDeclarationSummary
            declaration={declaration}
            estado={estado}
            medios={mediosList}
            salidas={salidasList}
          />
          <CashOutflowsSection
            salidas={salidasList}
            fecha={fechaVista}
            isClosed
            onChanged={() => fetchDeclaration(selectedDate)}
          />
        </div>
      ) : declaration ? (
        // Sin declaración (error de carga) no se pinta el formulario: el error ya se ve
        // arriba y el aviso de actualizar Ualdo confundiría al jefe.
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {waitingRunfood && (!alreadyDeclaredWaiting || editingWaitingCount) && (
            <DeclarationNotice tone="warning">
              RunFood todavía no cierra la caja. Puedes declarar ahora: Ualdo compara tu conteo cuando llegue.
            </DeclarationNotice>
          )}
          {alreadyDeclaredWaiting && !editingWaitingCount ? (
            <WaitingRunfoodCard declaration={declaration} onEdit={() => setEditingWaitingCount(true)} />
          ) : (
            <CashDeclarationForm declaration={declaration} fecha={selectedDate} onSuccess={handleSuccess} />
          )}
          <CashOutflowsSection
            salidas={salidasList}
            fecha={fechaVista}
            isClosed={false}
            onChanged={() => fetchDeclaration(selectedDate)}
          />
        </div>
      ) : null}
    </div>
  );
}
