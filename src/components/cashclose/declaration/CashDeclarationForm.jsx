import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { submitDeclaration, RECOUNT_MESSAGE } from '../../../services/cashCloseClient';
import DeclarationMethodRow from './DeclarationMethodRow';
import DeclarationGroupBlock from './DeclarationGroupBlock';
import DeclarationCauseFields from './DeclarationCauseFields';
import DeclarationNotice from './DeclarationNotice';
import {
  GRUPO_EFECTIVO,
  MOTOR_SIN_LISTA,
  parseDec,
  gruposSinLista,
  mediosDelGrupo,
  mediosDelEnvio,
  montarValoresIniciales,
} from './declarationHelpers';

const AYUDA_PROPINAS = 'El total de propinas del día, en efectivo y en vouchers';

export default function CashDeclarationForm({ declaration, fecha, onSuccess }) {
  const mediosList = Array.isArray(declaration?.medios) ? declaration.medios : [];
  const efectivoItem = mediosList.find((m) => m.medio === GRUPO_EFECTIVO);
  const grupos = mediosList.filter((m) => m.medio !== GRUPO_EFECTIVO);
  const gruposPintables = grupos.filter((g) => mediosDelGrupo(g).length > 0);
  // Brief 72p_fix: sin la lista de medios del motor no se puede declarar por medio.
  const sinListaDelMotor = grupos.length === 0 || gruposSinLista(grupos).length > 0;

  // Brief 70p: en un borrador el campo arranca vacío. Si todavía no declaró el jefe,
  // lo que llega en "declarado" es el conteo del cajero de RunFood, no lo contado aquí.
  const yaDeclaroElJefe = declaration?.declared_by !== null && declaration?.declared_by !== undefined;
  const valorInicial = (item) => {
    if (!yaDeclaroElJefe || item?.declarado === null || item?.declarado === undefined) return '';
    return String(item.declarado);
  };
  const propinasItem = declaration?.propinas === null || declaration?.propinas === undefined
    ? null
    : { declarado: declaration.propinas };

  const [efectivoContado, setEfectivoContado] = useState(() => valorInicial(efectivoItem));
  const [propinas, setPropinas] = useState(() => valorInicial(propinasItem));
  const [mediosValues, setMediosValues] = useState(() => montarValoresIniciales(grupos, valorInicial));
  const [recountMode, setRecountMode] = useState(Boolean(declaration?.recount_count > 0));
  const [recountMessage, setRecountMessage] = useState(null);
  const [showCauseSelector, setShowCauseSelector] = useState(Boolean(declaration?.recount_count >= 1));
  const [differenceCause, setDifferenceCause] = useState(declaration?.difference_cause || '');
  const [differenceExplanation, setDifferenceExplanation] = useState(declaration?.difference_explanation || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  const validar = () => {
    if (parseDec(efectivoContado) === null) return 'Ingresa el monto de efectivo contado.';
    if (parseDec(propinas) === null) return 'Ingresa el monto de propinas (usa 0 si no hubo).';
    if (!showCauseSelector) return null;
    if (!differenceCause) return 'Selecciona la causa de la diferencia.';
    if (['otro', 'faltante_sin_explicar'].includes(differenceCause) && !differenceExplanation.trim()) {
      return 'La explicación es obligatoria para esta causa.';
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (sinListaDelMotor) return;

    const err = validar();
    if (err) { setFormError(err); return; }

    const payload = {
      efectivo_contado: efectivoContado,
      propinas,
      medios: mediosDelEnvio(grupos, mediosValues),
    };
    if (showCauseSelector && differenceCause) {
      payload.difference_cause = differenceCause;
      if (differenceExplanation.trim()) payload.difference_explanation = differenceExplanation.trim();
    }

    setIsSubmitting(true);
    const res = await submitDeclaration(fecha, payload);
    setIsSubmitting(false);

    if (res.ok) {
      if (res.waitingRunfood || res.data?.status === 'esperando_runfood') {
        onSuccess?.(
          res.message || res.data?.message || 'Guardé tu conteo. Ualdo lo compara cuando llegue el cierre de RunFood.'
        );
        return;
      }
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

  const bloqueado = isSubmitting || sinListaDelMotor;
  const buttonLabel = isSubmitting
    ? 'Enviando...'
    : showCauseSelector ? 'Enviar con justificación' : recountMode ? 'Enviar recuento' : 'Enviar cierre';

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {recountMessage && <DeclarationNotice tone="warning">{recountMessage}</DeclarationNotice>}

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

      {gruposPintables.map((grupo) => (
        <DeclarationGroupBlock
          key={grupo.medio}
          grupo={grupo}
          valores={mediosValues}
          onChange={(k, val) => setMediosValues((prev) => ({ ...prev, [k]: val }))}
        />
      ))}

      {sinListaDelMotor && (
        <DeclarationNotice tone="warning" role="status">{MOTOR_SIN_LISTA}</DeclarationNotice>
      )}

      <DeclarationMethodRow
        medio="propinas"
        etiqueta="Propinas"
        help={AYUDA_PROPINAS}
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

      {formError && <DeclarationNotice>{formError}</DeclarationNotice>}

      <button
        type="submit"
        disabled={bloqueado}
        className="btn-primary"
        style={{
          padding: '12px 24px',
          borderRadius: '9999px',
          fontSize: '13px',
          fontWeight: 600,
          border: 'none',
          background: 'var(--accent)',
          color: 'var(--bg-dark)',
          cursor: bloqueado ? 'not-allowed' : 'pointer',
          opacity: sinListaDelMotor ? 0.6 : 1,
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
