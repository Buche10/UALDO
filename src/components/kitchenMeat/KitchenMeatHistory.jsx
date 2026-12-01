import React, { useCallback, useState } from 'react';
import { usePagedList } from '../../hooks/usePagedList';
import { fetchKitchenMeatMovements } from '../../services/kitchenMeatClient';
import { inputBase, labelBase, pillButton } from './kitchenMeatStyles';
import KitchenMeatHistoryRow from './KitchenMeatHistoryRow';

const EMPTY_MESSAGE = 'No hay movimientos de carnes de cocina en esta fecha.';

/** Historial paginado de movimientos de cocina, con filtro por corte. */
export default function KitchenMeatHistory({ date, cuts }) {
  const [itemId, setItemId] = useState('');
  const fetchPage = useCallback(
    (page) => fetchKitchenMeatMovements({ date, itemId: itemId === '' ? null : Number(itemId), page }),
    [date, itemId],
  );
  const { items, loading, error, hasMore, loadMore } = usePagedList(fetchPage, {
    errorMessage: 'No se pudieron cargar los movimientos.',
  });

  return (
    <section aria-label="Historial de movimientos" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label htmlFor="kitchen-meat-history-filter" style={labelBase}>Corte</label>
        <select
          id="kitchen-meat-history-filter"
          value={itemId}
          onChange={(event) => setItemId(event.target.value)}
          style={inputBase}
        >
          <option value="">Todos los cortes</option>
          {cuts.map((cut) => (
            <option key={cut.inventory_item_id} value={cut.inventory_item_id}>{cut.nombre}</option>
          ))}
        </select>
      </div>

      {error && <p role="alert" style={{ ...labelBase, color: 'var(--error)' }}>{error}</p>}

      {items.length > 0 && (
        <ul style={{ margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {items.map((movement) => (
            <KitchenMeatHistoryRow key={movement.id} movement={movement} />
          ))}
        </ul>
      )}

      {loading && <p style={labelBase}>Cargando movimientos...</p>}
      {!loading && !error && items.length === 0 && <p style={labelBase}>{EMPTY_MESSAGE}</p>}

      {hasMore && !loading && (
        <button type="button" onClick={loadMore} style={pillButton}>
          Cargar más
        </button>
      )}
    </section>
  );
}
