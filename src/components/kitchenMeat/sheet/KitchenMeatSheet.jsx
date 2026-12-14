import React, { useEffect, useState } from 'react';
import { PackagePlus, PlusCircle } from 'lucide-react';
import { finishKitchenMeatSheet, saveKitchenMeatCount } from '../../../services/kitchenMeatSheetClient';
import { ABILITIES, can } from '../../../services/permissions';
import { daysAgoDateString } from '../../../services/dateStrings';
import { errorAlert, mutedText, pillButton, secondaryButton, disabledButton } from '../kitchenMeatStyles';
import KitchenMeatWithdrawDialog from '../KitchenMeatWithdrawDialog';
import SheetHeader from './SheetHeader';
import SheetCutCard from './SheetCutCard';
import ArrivalDialog from './ArrivalDialog';
import VoidArrivalDialog from './VoidArrivalDialog';
import { changedLines, groupSheetCuts, hasPendingChanges, LEAVE_DAY_MESSAGE, lineBatches, validateExistence } from './kitchenSheetHelpers';

const SAVE_NOTICE = 'Existencia guardada.';
const FINISH_LABELS = { kitchen: 'Terminar planilla de cocina', warehouse: 'Terminar planilla de bodega' };
const SAVE_LABELS = { kitchen: 'Guardar existencia de cocina', warehouse: 'Guardar existencia de bodega' };
const LOCATIONS = ['kitchen', 'warehouse'];

/**
 * Planilla del día (Brief 71p). La cocina anota, Ualdo calcula en otro lado:
 * acá no aparece ninguna cifra que calcule el motor.
 */
export default function KitchenMeatSheet({ model, user, onNotice, onPendingChange }) {
  const [drafts, setDrafts] = useState({ kitchen: {}, warehouse: {} });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(null);
  const [missing, setMissing] = useState([]);
  const [failure, setFailure] = useState(null);
  const [arrivalOpen, setArrivalOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const cortes = model.data?.cortes ?? [];
  const canVoid = can(user, ABILITIES.MEAT_KITCHEN_EXPECTED);
  const canWithdraw = can(user, ABILITIES.MEAT_KITCHEN_WITHDRAW);
  const yesterday = daysAgoDateString(1);
  const pending = hasPendingChanges(cortes, drafts);

  // Los borradores viven en la planilla: la vista pregunta si quiere salir de ella.
  useEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);

  useEffect(() => () => onPendingChange?.(false), [onPendingChange]);

  const handleCountChange = (place, itemId, value) => {
    const cut = cortes.find((row) => row.inventory_item_id === Number(itemId));
    setDrafts((prev) => ({ ...prev, [place]: { ...prev[place], [itemId]: value } }));
    setErrors((prev) => ({ ...prev, [`${place}:${itemId}`]: undefined }));
    const message = validateExistence(value, cut);
    if (message) setErrors((prev) => ({ ...prev, [`${place}:${itemId}`]: message }));
  };

  const handleDayChange = (key) => {
    if (pending && !window.confirm(LEAVE_DAY_MESSAGE)) return;
    model.setDate(key === 'yesterday' ? yesterday : model.today);
    setMissing([]);
    setFailure(null);
  };

  const sendChanges = async (place) => {
    const lines = changedLines(cortes, drafts, place);
    let fresh = null;

    for (const batch of lineBatches(lines)) {
      const res = await saveKitchenMeatCount({ date: model.date, location: place, lines: batch });
      if (!res.ok) return res;
      fresh = res.data;
    }
    return { ok: true, data: fresh };
  };

  const handleSave = async (place) => {
    if (saving) return;
    setSaving(place);
    setFailure(null);
    const res = await sendChanges(place);
    setSaving(null);

    if (!res.ok) {
      setFailure(res.error || 'No se pudo guardar la existencia.');
      return;
    }
    if (res.data) model.applySheet(res.data);
    onNotice(SAVE_NOTICE);
  };

  const handleFinish = async (place) => {
    if (saving) return;
    setSaving(place);
    setFailure(null);
    const saved = await sendChanges(place);
    if (!saved.ok) {
      setSaving(null);
      setFailure(saved.error || 'No se pudo guardar la existencia.');
      return;
    }

    const res = await finishKitchenMeatSheet({ date: model.date, location: place });
    setSaving(null);
    setMissing(res.faltantes ?? []);

    if (!res.ok) {
      setFailure(res.mensaje || res.error || 'No se pudo terminar la planilla.');
      return;
    }
    onNotice(res.mensaje);
    model.reload(model.date);
  };

  const handleArrivalRegistered = (message) => {
    setArrivalOpen(false);
    onNotice(message);
    model.reload(model.date);
  };

  const handleVoided = (message) => {
    setVoidTarget(null);
    onNotice(message);
    model.reload(model.date);
  };

  const handleWithdrawn = (message) => {
    setWithdrawOpen(false);
    onNotice(message);
    model.reload(model.date);
  };

  const busy = Boolean(saving);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <SheetHeader
        sheet={model.data}
        date={model.date}
        today={model.today}
        yesterday={yesterday}
        loading={model.loading}
        onDayChange={handleDayChange}
        onRefresh={() => model.reload(model.date)}
      />

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button type="button" onClick={() => setArrivalOpen(true)} style={pillButton}>
          <PlusCircle size={18} aria-hidden="true" />
          Llegó carne
        </button>
        {canWithdraw && (
          <button type="button" onClick={() => setWithdrawOpen(true)} style={secondaryButton}>
            <PackagePlus size={18} aria-hidden="true" />
            Sacar de bodega
          </button>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {LOCATIONS.map((place) => (
          <SheetActions
            key={place}
            place={place}
            pending={hasPendingChanges(cortes, drafts, place)}
            saving={busy}
            onSave={handleSave}
            onFinish={handleFinish}
          />
        ))}
      </div>

      {failure && <p role="alert" style={errorAlert}>{failure}</p>}

      {model.error && (
        <div role="alert" style={{ ...errorAlert, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <span>{model.error}</span>
          <button type="button" onClick={() => model.reload(model.date)} style={{ ...secondaryButton, minHeight: 44 }}>
            Reintentar
          </button>
        </div>
      )}

      {model.loading && <p style={mutedText}>Cargando la planilla...</p>}

      {!model.loading && !model.error && model.data && (
        <SheetGroups
          groups={groupSheetCuts(cortes)}
          drafts={drafts}
          errors={errors}
          missing={missing}
          busy={busy}
          canVoid={canVoid}
          onChange={handleCountChange}
          onVoid={setVoidTarget}
        />
      )}

      {arrivalOpen && (
        <ArrivalDialog cortes={cortes} onClose={() => setArrivalOpen(false)} onSuccess={handleArrivalRegistered} />
      )}
      {voidTarget && (
        <VoidArrivalDialog
          arrival={voidTarget.arrival}
          cut={voidTarget.cut}
          onClose={() => setVoidTarget(null)}
          onSuccess={handleVoided}
        />
      )}
      {withdrawOpen && (
        <KitchenMeatWithdrawDialog
          cuts={cortes}
          showStock={false}
          onClose={() => setWithdrawOpen(false)}
          onSuccess={handleWithdrawn}
        />
      )}
    </div>
  );
}

/** Guardar y terminar de una ubicación, con el aviso de cambios sin guardar. */
function SheetActions({ place, pending, saving, onSave, onFinish }) {
  const label = place === 'kitchen' ? 'cocina' : 'bodega';
  return (
    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
      <button
        type="button"
        onClick={() => onSave(place)}
        disabled={saving}
        style={{ ...(pending ? pillButton : secondaryButton), ...(saving ? disabledButton : {}) }}
      >
        {saving === place ? 'Guardando...' : SAVE_LABELS[place]}
      </button>
      <button
        type="button"
        onClick={() => onFinish(place)}
        disabled={saving}
        style={{ ...secondaryButton, ...(saving ? disabledButton : {}) }}
      >
        {saving === place ? 'Enviando...' : FINISH_LABELS[place]}
      </button>
      {pending && <span style={{ ...mutedText, color: 'var(--warning)' }}>Cambios sin guardar en {label}</span>}
    </div>
  );
}

/** Cortes por grupo, en el orden del papel. */
function SheetGroups({ groups, drafts, errors, missing, busy, canVoid, onChange, onVoid }) {
  if (groups.length === 0) {
    return <p style={mutedText}>No hay cortes de carne registrados en este negocio.</p>;
  }

  return groups.map((group) => (
    <section key={group.grupo} aria-label={`Grupo ${group.grupo}`} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <h3 style={{ margin: 0, fontSize: '12px', fontWeight: 700, letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
        {group.grupo}
      </h3>
      {group.cortes.map((cut) => (
        <SheetCutCard
          key={cut.inventory_item_id ?? cut.nombre}
          cut={cut}
          drafts={drafts}
          errors={errors}
          missing={missing.includes(cut.nombre)}
          busy={busy}
          canVoid={canVoid}
          onChange={onChange}
          onVoid={(arrival) => onVoid({ arrival, cut })}
        />
      ))}
    </section>
  ));
}
