import { useEffect, useRef, useState } from 'react';
import { generateClientUuid } from './useMovementSubmit';
import { correctIngreso, createIngreso } from '../services/ingresosClient';
import { normalizeIngresoQuantity } from '../services/ingresosNormalizers';
import { listSuppliers } from '../services/purchasesClient';
import { useItemSearch } from './useItemSearch';
import { useKitchenMeatOnly } from './useKitchenMeatOnly';
import {
  annotatableAreas,
  initialArea,
  offeredItems,
  origenOptions,
} from '../components/ingresos/ingresoHelpers';
import { origenLabel } from '../components/ingresos/ingresoText';

const QTY_MESSAGE = 'La cantidad debe ser un número mayor que 0, con hasta 3 decimales.';

function itemFromIngreso(ingreso) {
  if (!ingreso?.insumo?.id) return null;
  const { id, nombre, unidad } = ingreso.insumo;
  return { id, name: nombre, unit: unidad };
}

function validate({ item, quantity, note }) {
  const errors = {};
  if (!item?.id) errors.inventory_item_id = ['Elige un insumo.'];
  if (!normalizeIngresoQuantity(quantity)) errors.quantity = [QTY_MESSAGE];
  if (String(note || '').trim().length > 255) errors.note = ['La nota no puede pasar de 255 caracteres.'];
  return errors;
}

/**
 * Áreas que ofrece el formulario. Al corregir incluye la del ingreso aunque el
 * usuario no pueda elegirla hoy: se muestra elegida y el motor decide.
 */
function areasFor(user, ingreso) {
  const allowed = annotatableAreas(user);
  if (ingreso?.area && !allowed.includes(ingreso.area)) return [...allowed, ingreso.area];
  return allowed;
}

/**
 * Proveedores del formulario. El motor solo devuelve el nombre del proveedor
 * de un ingreso, así que al corregir se elige el proveedor con ese nombre.
 */
function useIngresoSuppliers(ingreso) {
  const [suppliers, setSuppliers] = useState(null);
  const [supplierId, setSupplierId] = useState('');
  const [supplierTouched, setSupplierTouched] = useState(false);

  useEffect(() => {
    let mounted = true;
    listSuppliers().then((res) => {
      if (mounted) setSuppliers(res.ok ? (res.data?.data || []) : null);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!suppliers || !ingreso?.proveedor || supplierTouched) return;
    const match = suppliers.find((supplier) => supplier.name === ingreso.proveedor);
    if (match) setSupplierId(String(match.id));
  }, [suppliers, ingreso, supplierTouched]);

  const changeSupplier = (value) => {
    setSupplierTouched(true);
    setSupplierId(value);
  };

  return { suppliers, supplierId, changeSupplier, supplierTouched };
}

/**
 * Formulario de anotar (Brief 63p) y de corregir cuando llega `ingreso`.
 * Al corregir arranca con lo que devolvió el motor (`area`, `insumo`, `quantity`,
 * `note`, `origen`) y no lo cambia en silencio. Reutiliza el `client_uuid`
 * mientras el usuario reintenta el mismo formulario.
 */
export function useIngresoForm({ user, ingreso = null, onDone }) {
  const kitchenMeatOnly = useKitchenMeatOnly(true);
  const areas = areasFor(user, ingreso);
  const [item, setItem] = useState(() => itemFromIngreso(ingreso));
  const [term, setTerm] = useState('');
  const [quantity, setQuantity] = useState(() => (ingreso?.quantity != null ? String(ingreso.quantity) : ''));
  const [location, setLocation] = useState(() => ingreso?.area || initialArea(areas));
  const [origen, setOrigen] = useState(ingreso?.origen || 'compra');
  const [note, setNote] = useState(ingreso?.note || '');
  const { suppliers, supplierId, changeSupplier, supplierTouched } = useIngresoSuppliers(ingreso);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const clientUuidRef = useRef(generateClientUuid());

  const search = useItemSearch(term);
  const items = offeredItems(search.results, location, kitchenMeatOnly);
  const baseOrigens = origenOptions(location, kitchenMeatOnly);
  // El origen del ingreso sigue como opción aunque hoy no se ofrezca; el motor valida.
  const origens = origen && !baseOrigens.some((option) => option.value === origen)
    ? [...baseOrigens, { value: origen, label: origenLabel(origen) }]
    : baseOrigens;

  const changeLocation = (value) => {
    setLocation(value);
    if (!origenOptions(value, kitchenMeatOnly).some((option) => option.value === origen)) setOrigen('compra');
    if (value === 'kitchen' && kitchenMeatOnly === true && item?.requires_lot) setItem(null);
    setFieldErrors((prev) => ({ ...prev, location: undefined, origen: undefined }));
  };

  const resetAfterCreate = () => {
    setItem(null);
    setTerm('');
    setQuantity('');
    setNote('');
    changeSupplier('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    const errors = validate({ item, quantity, note });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setSubmitting(true);
    const payload = {
      inventory_item_id: item.id,
      quantity: normalizeIngresoQuantity(quantity),
      location,
      origen,
      note: String(note || '').trim(),
      client_uuid: clientUuidRef.current,
    };
    // Al corregir, el proveedor solo viaja si es el del ingreso o si el usuario
    // lo cambió: el motor conserva el suyo cuando la clave no viene, y lo borra si viene vacío.
    if (!ingreso || supplierTouched || supplierId) payload.supplier_id = supplierId || null;
    const res = ingreso
      ? await correctIngreso(ingreso.id, { ...payload }, ingreso.version)
      : await createIngreso(payload);
    setSubmitting(false);
    if (!res.ok) {
      setFieldErrors(res.fieldErrors || {});
      setError(res.error);
      // Si otro ya decidió el ingreso, la pestaña muestra el mensaje y recarga.
      if (res.conflict) onDone(res);
      return;
    }
    clientUuidRef.current = generateClientUuid();
    if (!ingreso) resetAfterCreate();
    onDone(res);
  };

  const chooseItem = (chosen) => {
    setItem(chosen?.id ? { id: chosen.id, name: chosen.name, unit: chosen.unit, requires_lot: Boolean(chosen.requires_lot) } : null);
    setTerm('');
    setFieldErrors((prev) => ({ ...prev, inventory_item_id: undefined }));
  };

  return {
    ingreso, kitchenMeatOnly, areas, origens, items, item, term, setTerm, chooseItem,
    quantity, setQuantity, location, changeLocation, origen, setOrigen,
    supplierId, changeSupplier, suppliers, note, setNote,
    fieldErrors, error, submitting, submit, search,
  };
}

export function errorText(fieldError) {
  if (Array.isArray(fieldError)) return fieldError.join(', ');
  return fieldError || null;
}
