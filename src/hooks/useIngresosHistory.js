import { useCallback, useEffect, useState } from 'react';
import { getIngreso } from '../services/ingresosClient';
import { useIngresoList } from './useIngresoList';

/**
 * Historial de un día (Brief 63p): la lista de ese día y el detalle del
 * ingreso que se toca, con sus eventos.
 */
export function useIngresosHistory({ fecha, initialId = null }) {
  const list = useIngresoList({ fecha });
  const [selectedId, setSelectedId] = useState(initialId);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  const openDetail = useCallback(async (id) => {
    setSelectedId(id);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    const res = await getIngreso(id);
    setDetailLoading(false);
    if (!res.ok) {
      setDetailError(res.error || 'No se pudo cargar el ingreso.');
      return;
    }
    setDetail(res.data?.data || null);
  }, []);

  const closeDetail = useCallback(() => {
    setSelectedId(null);
    setDetail(null);
    setDetailError(null);
  }, []);

  // Un aviso con `id` abre el detalle de ese ingreso de una vez.
  useEffect(() => {
    if (initialId) openDetail(initialId);
  }, [initialId, openDetail]);

  return { ...list, selectedId, detail, detailLoading, detailError, openDetail, closeDetail };
}
