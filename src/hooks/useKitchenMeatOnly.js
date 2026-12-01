import { useEffect, useState } from 'react';
import { getKitchenSettings } from '../services/ingresosClient';

/**
 * Si el negocio tiene "cocina solo carne" (Brief 63p). El motor solo deja
 * leerlo con settings.manage: si falla (403), se deja en null y la app
 * no filtra; el motor sigue rechazando con su mensaje junto al campo.
 */
export function useKitchenMeatOnly(enabled = true) {
  const [kitchenMeatOnly, setKitchenMeatOnly] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let mounted = true;
    getKitchenSettings().then((res) => {
      if (!mounted) return;
      setKitchenMeatOnly(res.ok ? res.data?.data?.kitchen_meat_only === true : null);
    });
    return () => {
      mounted = false;
    };
  }, [enabled]);

  return kitchenMeatOnly;
}
