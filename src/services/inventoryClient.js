import { request } from './apiClient';

/**
 * Cliente de inventario contra UaldoBusiness (/api/v1/inventory).
 *
 * Es la misma base de datos que consulta el asistente Ualdo, así que lo que se
 * registra desde la pestaña Inventario se ve de inmediato en el chat.
 * Antes apuntaba a NexoTeams (/mobile/inventory), un inventario separado.
 */

const MAX_PAGES = 20; // 50 ítems por página en el backend → hasta 1000 insumos.

// Tipos del formulario de la app → "kind" que acepta UaldoBusiness.
const MOVEMENT_KIND = {
  input: 'entrada',
  output: 'salida',
  adjustment: 'conteo', // fija el stock en la cantidad indicada
  waste: 'merma',
};

export const toMovementKind = (type) => MOVEMENT_KIND[type] || type;

const newClientUuid = () => {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  } catch { /* sin crypto */ }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
};

const toNumberOrNull = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/**
 * Trae todas las páginas del inventario y devuelve
 * { ok, data: { items, summary: { total_items, low_stock_count } } }.
 */
export const fetchInventory = async () => {
  const items = [];
  let lowStockCount = 0;
  let total = 0;

  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await request(`/inventory?page=${page}`);
    if (!res.ok) return { ok: false, status: res.status, error: res.error || 'No se pudo cargar el inventario' };

    const data = res.data || {};
    const pageItems = data.items || data.data || [];
    items.push(...pageItems.map((item) => ({ ...item, code: item.code || item.sku || null })));
    lowStockCount = data.totals?.low_stock_count ?? lowStockCount;
    total = data.totals?.count ?? data.meta?.total ?? items.length;

    const lastPage = data.meta?.last_page ?? 1;
    if (page >= lastPage) break;
  }

  return {
    ok: true,
    data: {
      items,
      summary: { total_items: total, low_stock_count: lowStockCount },
    },
  };
};

export const fetchInventoryAlerts = async () => {
  const res = await request('/inventory/alerts');
  if (!res.ok) return { ok: false, status: res.status, error: res.error };
  return { ok: true, data: { alerts: res.data?.alerts || [] } };
};

/**
 * Registra un movimiento sobre un insumo existente.
 * movementData: { type: 'input'|'output'|'adjustment'|'waste', quantity, reason }
 */
export const addInventoryMovement = async (itemId, movementData) => {
  if (!itemId) {
    return { ok: false, status: 400, error: 'Selecciona un insumo existente del inventario.' };
  }
  const body = {
    kind: toMovementKind(movementData.type || movementData.kind),
    quantity: Number(movementData.quantity),
    client_uuid: newClientUuid(),
  };
  if (movementData.reason && movementData.reason.trim()) body.reason = movementData.reason.trim();

  return request(`/inventory/${itemId}/movements`, { method: 'POST', body });
};

/**
 * Crea un insumo. UaldoBusiness lo crea con stock 0; si el formulario trae stock
 * inicial, se registra después como una entrada.
 */
export const createInventoryItem = async (itemData) => {
  const body = {
    name: (itemData.name || '').trim(),
    unit: (itemData.unit || 'unidad').trim(),
    type: itemData.type || 'supply',
  };
  const minStock = toNumberOrNull(itemData.min_stock);
  const reorderPoint = toNumberOrNull(itemData.reorder_point);
  if (minStock !== null) body.min_stock = minStock;
  if (reorderPoint !== null) body.reorder_point = reorderPoint;
  if (itemData.supplier && itemData.supplier.trim()) body.supplier = itemData.supplier.trim();
  if (itemData.code && itemData.code.trim()) body.sku = itemData.code.trim();

  const res = await request('/inventory/items', { method: 'POST', body });
  if (!res.ok) {
    if (res.status === 403) {
      return { ...res, error: 'Solo el dueño puede crear insumos nuevos.' };
    }
    return res;
  }

  const initialStock = toNumberOrNull(itemData.stock);
  const created = res.data?.item;
  if (created?.id && initialStock !== null && initialStock > 0) {
    const mov = await addInventoryMovement(created.id, {
      type: 'input',
      quantity: initialStock,
      reason: 'Stock inicial',
    });
    if (!mov.ok) {
      return {
        ok: false,
        status: mov.status,
        error: `El insumo se creó, pero no se pudo cargar el stock inicial: ${mov.error || 'error desconocido'}`,
      };
    }
  }

  return res;
};

/**
 * Busca un insumo ya cargado por código/SKU o nombre (sin distinguir mayúsculas).
 */
export const findItemByIdentifier = (items, identifier) => {
  const term = (identifier || '').trim().toLowerCase();
  if (!term) return null;
  const byCode = items.find((i) => (i.code || i.sku || '').toLowerCase() === term);
  if (byCode) return byCode;
  const byName = items.find((i) => (i.name || '').toLowerCase() === term);
  if (byName) return byName;
  const partial = items.filter((i) => (i.name || '').toLowerCase().includes(term));
  return partial.length === 1 ? partial[0] : null;
};
