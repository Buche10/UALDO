import { useCallback, useEffect, useState } from 'react';
import { listAllIngresos } from '../services/ingresosClient';

/**
 * Lista de ingresos con carga, error y recarga (Brief 63p).
 * Trae todas las páginas del motor y las ordena con `sort` si hace falta.
 */
export function useIngresoList(filters, sort = null) {
  const filterKey = JSON.stringify(filters || {});
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await listAllIngresos(JSON.parse(filterKey));
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'No se pudieron cargar los ingresos.');
      return false;
    }
    setItems(sort ? sort(res.ingresos) : res.ingresos);
    return true;
  }, [filterKey, sort]);

  useEffect(() => {
    load();
  }, [load]);

  return { items, setItems, loading, error, load };
}
