import React, { useState } from 'react';
import { AlertTriangle, AlertCircle, RefreshCw } from 'lucide-react';
import { submitDeclaration, RECOUNT_MESSAGE } from '../../../services/cashCloseClient';
import DeclarationMethodRow from './DeclarationMethodRow';
import DeclarationCauseFields from './DeclarationCauseFields';

function parseDec(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = parseFloat(String(raw).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export default function CashDeclarationForm({ declaration, fecha, onSuccess }) {
  const mediosList = Array.isArray(declaration?.medios) ? declaration.medios : [];
  const efectivoItem = mediosList.find((m) => m.medio === 'efectivo');
  const nonCashMedios = mediosList.filter((m) => m.medio !== 'efectivo');

  // Brief 70p: en un borrador el campo arranca vacío. Si todavía no declaró el jefe,
  // lo que llega en "declarado" es el conteo del cajero de RunFood, no lo contado aquí.
  const yaDeclaroElJefe = declaration?.declared_by !== null && declaration?.declared_by !== undefined;
  const valorInicial = (item) => {
    if (!yaDeclaroElJefe || item?.declarado === null || item?.declarado === undefined) return '';
    return String(item.declarado);
  };

  const [efectivoContado, setEfectivoContado] = useState(() => valorInicial(efectivoItem));
  const [propinas, setPropinas] = useState(() => {
    if (!yaDeclaroElJefe || declaration?.propinas === null || declaration?.propinas === undefined) return '';
    return String(declaration.propinas);
  });
  const [mediosValues, setMediosValues] = useState(() => {
    const initial = {};
    for (const m of nonCashMedios) {
      initial[m.medio] = valorInicial(m);
    }
    return initial;
  });

  const [recountMode, setRecountMode] = useState(Boolean(declaration?.recount_count > 0));
  const [recountMessage, setRecountMessage] = useState(null);
  const [showCauseSelector, setShowCauseSelector] = useState(Boolean(declaration?.recount_count >= 1));
  const [differenceCause, setDifferenceCause] = useState(declaration?.difference_cause || '');
  const [differenceExplanation, setDifferenceExplanation] = useState(declaration?.difference_explanation || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  const validateSubmission = () => {
    if (parseDec(efectivoContado) === null) return 'Ingresa el monto de efectivo contado.';
    if (parseDec(propinas) === null) return 'Ingresa el monto de propinas (usa 0 si no hubo).';
    if (showCauseSelector) {
      if (!differenceCause) return 'Selecciona la causa de la diferencia.';
      if (['otro', 'faltante_sin_explicar'].includes(differenceCause) && !differenceExplanation.trim()) {
        return 'La explicación es obligatoria para esta causa.';
      }
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    const err = validateSubmission();
    if (err) { setFormError(err); return; }

    const payload = {
      efectivo_contado: efectivoContado,
      propinas,
      medios: nonCashMedios.map((m) => ({ medio: m.medio, monto: mediosValues[m.medio] !== '' ? mediosValues[m.medio] : '0.00' })),
    };
    if (showCauseSelector && differenceCause) {
      payload.difference_cause = differenceCause;
      if (differenceExplanation.trim()) payload.difference_explanation = differenceExplanation.trim();
    }

    setIsSubmitting(true);
    const res = await submitDeclaration(fecha, payload);
    setIsSubmitting(false);

    if (res.ok) {
      const isRev = res.data?.data?.estado === 'revision' || res.data?.estado === 'revision';
      onSuccess?.(isRev ? 'Cierre en revisión.' : 'Cierre enviado. Cuadró.');
      return;
    }
    if (res.isRecount || res.recount) {
      setRecountMode(true);
      setRecountMessage(res.message || RECOUNT_MESSAGE);
      return;
    }
    if (res.status === 422 && recountMode) {
      setShowCauseSelector(true);
      setFormError(res.error || 'Indica la causa y explicación de la diferencia.');
      return;
    }
    setFormError(res.error || 'Error al enviar la declaración.');
  };

  const buttonLabel = isSubmitting ? 'Enviando...' : showCauseSelector ? 'Enviar con justificación' : recountMode ? 'Enviar recuento' : 'Enviar cierre';

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {recountMessage && (
        <div role="alert" style={{ padding: '12px 14px', borderRadius: '12px', background: 'var(--warning-soft)', border: '1px solid var(--border-warning)', color: 'var(--warning)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertTriangle size={18} />
          <span>{recountMessage}</span>
        </div>
      )}

      <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>
        Escribe lo que contaste. Ualdo lo compara con RunFood cuando envías. Si de un medio no hubo
        cobros, escribe 0.
      </p>

      <DeclarationMethodRow
        medio="efectivo"
        etiqueta="Efectivo contado"
        value={efectivoContado}
        onChange={(_, val) => setEfectivoContado(val)}
      />

      {nonCashMedios.map((m) => {
        const isDecoracion = m.medio === 'decoracion';
        return (
          <DeclarationMethodRow
            key={m.medio}
            medio={m.medio}
            etiqueta={isDecoracion ? 'Decoración' : (m.etiqueta || m.medio)}
            help={isDecoracion ? 'Lo cobrado por decoración (efectivo, tarjeta y transferencia)' : ''}
            value={mediosValues[m.medio] || ''}
            onChange={(k, val) => setMediosValues((prev) => ({ ...prev, [k]: val }))}
          />
        );
      })}

      <DeclarationMethodRow
        medio="propinas"
        etiqueta="Propinas"
        help="El total de propinas del día, en efectivo y en vouchers"
        value={propinas}
        onChange={(_, val) => setPropinas(val)}
      />

      {showCauseSelector && (
        <DeclarationCauseFields
          differenceCause={differenceCause}
          differenceExplanation={differenceExplanation}
          onCauseChange={setDifferenceCause}
          onExplanationChange={setDifferenceExplanation}
        />
      )}

      {formError && (
        <div role="alert" style={{ padding: '10px 14px', borderRadius: '12px', background: 'var(--error-soft)', border: '1px solid var(--border-error)', color: 'var(--error)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={16} />
          <span>{formError}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="btn-primary"
        style={{
          padding: '12px 24px',
          borderRadius: '9999px',
          fontSize: '13px',
          fontWeight: 600,
          border: 'none',
          background: 'var(--accent)',
          color: 'var(--bg-dark)',
          cursor: isSubmitting ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
        }}
      >
        {isSubmitting && <RefreshCw size={14} className="spin" />}
        <span>{buttonLabel}</span>
      </button>
    </form>
  );
}
