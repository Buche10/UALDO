import React, { useEffect, useState } from 'react';
import { PackagePlus, PlusCircle } from 'lucide-react';
import { ABILITIES, can } from '../../../services/permissions';
import { daysAgoDateString } from '../../../services/dateStrings';
import { errorAlert, mutedText, pillButton, secondaryButton } from '../kitchenMeatStyles';
import KitchenMeatWithdrawDialog from '../KitchenMeatWithdrawDialog';
import SheetHeader from './SheetHeader';
import SheetCutCard from './SheetCutCard';
import ArrivalDialog from './ArrivalDialog';
import VoidArrivalDialog from './VoidArrivalDialog';
import SheetActions from './SheetActions';
import { useSheetSubmit } from './useSheetSubmit';
import { groupSheetCuts, hasPendingChanges, LEAVE_DAY_MESSAGE, validateExistence } from './kitchenSheetHelpers';

const LOCATIONS = ['kitchen', 'warehouse'];

/**
 * Planilla del día (Brief 71p). La cocina anota, Ualdo calcula en otro lado:
 * acá no aparece ninguna cifra que calcule el motor.
 */
export default function KitchenMeatSheet({ model, user, onNotice, onPendingChange }) {
  const [drafts, setDrafts] = useState({ kitchen: {}, warehouse: {} });
  const [errors, setErrors] = useState({});
  const [arrivalOpen, setArrivalOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const cortes = model.data?.cortes ?? [];
  const canVoid = can(user, ABILITIES.MEAT_KITCHEN_EXPECTED);
  const canWithdraw = can(user, ABILITIES.MEAT_KITCHEN_WITHDRAW);
  const yesterday = daysAgoDateString(1);
  const pending = hasPendingChanges(cortes, drafts);
  const submit = useSheetSubmit({
    model,
    cortes,
    drafts,
    onNotice,
    onInvalid: (invalid) => setErrors((prev) => ({ ...prev, ...invalid })),
  });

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
    submit.reset();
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

  const busy = Boolean(submit.saving);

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
          missing={submit.missing}
          busy={busy}
          canVoid={canVoid}
          onChange={handleCountChange}
          onVoid={setVoidTarget}
        />
      )}

      {!model.loading && !model.error && model.data && cortes.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {LOCATIONS.map((place) => (
            <SheetActions
              key={place}
              place={place}
              pending={hasPendingChanges(cortes, drafts, place)}
              saving={submit.saving}
              onSave={submit.save}
              onFinish={submit.finish}
            />
          ))}
        </div>
      )}

      {submit.failure && <p role="alert" style={errorAlert}>{submit.failure}</p>}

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
