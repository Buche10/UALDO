import React from 'react';
import { useIngresoForm, errorText } from '../../hooks/useIngresoForm';
import { INVENTORY_LOCATIONS } from '../../services/inventoryLocations';
import { ErrorAlert, SoftButton } from './IngresoAlerts';
import { ACTIONS, CARD, FIELD_ERROR, INPUT, LABEL, MUTED, PILL_PRIMARY, TITLE, disabledStyle } from './ingresoStyles';

const ITEM_LIST_STYLE = { margin: '4px 0 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '4px' };
const ITEM_BUTTON_STYLE = { width: '100%', textAlign: 'left', padding: '8px 10px', borderRadius: '10px', border: '1px solid var(--border-glass)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '13px', cursor: 'pointer' };

function ItemField({ form }) {
  const { item, term, setTerm, items, chooseItem, fieldErrors, search } = form;
  const kitchenLimited = form.kitchenMeatOnly === true && form.location === 'kitchen';
  return (
    <div>
      <label htmlFor="ingreso-item-search" style={LABEL}>Insumo</label>
      {item ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
            {item.name}{item.unit ? ` (${item.unit})` : ''}
          </p>
          <SoftButton onClick={() => chooseItem(null)}>Cambiar</SoftButton>
        </div>
      ) : (
        <>
          <input
            id="ingreso-item-search"
            type="text"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Escribe al menos 2 letras"
            autoComplete="off"
            style={INPUT}
          />
          {search.searching && <p style={MUTED}>Buscando...</p>}
          {items.length > 0 && (
            <ul aria-label="Insumos encontrados" style={ITEM_LIST_STYLE}>
              {items.map((option) => (
                <li key={option.id}>
                  <button type="button" onClick={() => chooseItem(option)} style={ITEM_BUTTON_STYLE}>
                    {option.name}{option.unit ? ` (${option.unit})` : ''}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!search.searching && term.trim().length >= 2 && items.length === 0 && (
            <p style={MUTED}>
              {kitchenLimited
                ? 'En cocina solo se ofrecen insumos sin lote: la carne entra por la pestaña Carnes.'
                : 'No hay insumos con ese nombre.'}
            </p>
          )}
          {search.failed && <p style={MUTED}>No se pudo buscar el insumo. Vuelve a intentarlo.</p>}
        </>
      )}
      {errorText(fieldErrors.inventory_item_id) && <span style={FIELD_ERROR}>{errorText(fieldErrors.inventory_item_id)}</span>}
    </div>
  );
}

function QuantityField({ form }) {
  const unit = form.item?.unit;
  return (
    <div>
      <label htmlFor="ingreso-quantity" style={LABEL}>Cantidad{unit ? ` (${unit})` : ''}</label>
      <input
        id="ingreso-quantity"
        type="text"
        value={form.quantity}
        onChange={(event) => form.setQuantity(event.target.value)}
        placeholder="Ej: 2.5 o 2,5"
        style={INPUT}
      />
      {errorText(form.fieldErrors.quantity) && <span style={FIELD_ERROR}>{errorText(form.fieldErrors.quantity)}</span>}
    </div>
  );
}

function AreaField({ form }) {
  // Cada área con su nombre; la del ingreso corregido aparece aunque no esté en el catálogo.
  const options = form.areas.map((area) => INVENTORY_LOCATIONS.find((loc) => loc.value === area) || { value: area, label: area });
  return (
    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: '140px' }}>
        <label htmlFor="ingreso-area" style={LABEL}>Área</label>
        <select
          id="ingreso-area"
          value={form.location}
          onChange={(event) => form.changeLocation(event.target.value)}
          style={INPUT}
        >
          {options.map((loc) => <option key={loc.value} value={loc.value}>{loc.label}</option>)}
        </select>
        {errorText(form.fieldErrors.location) && <span style={FIELD_ERROR}>{errorText(form.fieldErrors.location)}</span>}
      </div>
      <div style={{ flex: 1, minWidth: '140px' }}>
        <label htmlFor="ingreso-origen" style={LABEL}>Origen</label>
        <select id="ingreso-origen" value={form.origen} onChange={(event) => form.setOrigen(event.target.value)} style={INPUT}>
          {form.origens.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        {errorText(form.fieldErrors.origen) && <span style={FIELD_ERROR}>{errorText(form.fieldErrors.origen)}</span>}
      </div>
    </div>
  );
}

function SupplierField({ form }) {
  if (form.suppliers === null) return null;
  return (
    <div>
      <label htmlFor="ingreso-supplier" style={LABEL}>Proveedor (opcional)</label>
      <select id="ingreso-supplier" value={form.supplierId} onChange={(event) => form.changeSupplier(event.target.value)} style={INPUT}>
        <option value="">Sin proveedor</option>
        {form.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
      </select>
    </div>
  );
}

function NoteField({ form }) {
  return (
    <div>
      <label htmlFor="ingreso-note" style={LABEL}>Nota (opcional)</label>
      <input
        id="ingreso-note"
        type="text"
        maxLength={255}
        value={form.note}
        onChange={(event) => form.setNote(event.target.value)}
        placeholder="Ej: llegó tarde o incompleto"
        style={INPUT}
      />
      {errorText(form.fieldErrors.note) && <span style={FIELD_ERROR}>{errorText(form.fieldErrors.note)}</span>}
    </div>
  );
}

/** Anotar ingreso, o corregirlo cuando llega `ingreso` (Brief 63p). */
export default function AnnotateForm({ user, ingreso = null, onDone, onCancel }) {
  const form = useIngresoForm({ user, ingreso, onDone });
  return (
    <form onSubmit={form.submit} aria-label={ingreso ? 'Corregir ingreso' : 'Anotar ingreso'} style={CARD}>
      {ingreso && <h3 style={TITLE}>Corregir: {ingreso.insumo?.nombre || 'ingreso'}</h3>}
      <ItemField form={form} />
      <QuantityField form={form} />
      <AreaField form={form} />
      <SupplierField form={form} />
      <NoteField form={form} />
      <ErrorAlert error={form.error} />
      <div style={ACTIONS}>
        {ingreso && <SoftButton onClick={onCancel}>Cancelar</SoftButton>}
        <button type="submit" disabled={form.submitting} style={{ ...PILL_PRIMARY, ...disabledStyle(form.submitting) }}>
          {form.submitting ? 'Guardando...' : (ingreso ? 'Guardar corrección' : 'Anotar ingreso')}
        </button>
      </div>
    </form>
  );
}
