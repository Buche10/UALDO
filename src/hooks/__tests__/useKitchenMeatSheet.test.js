import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useKitchenMeatSheet } from '../useKitchenMeatSheet';
import { fetchKitchenMeatSheet } from '../../services/kitchenMeatSheetClient';
import { todayDateString, daysAgoDateString } from '../../services/dateStrings';

vi.mock('../../services/kitchenMeatSheetClient', () => ({
  fetchKitchenMeatSheet: vi.fn(),
}));

const today = todayDateString();
const yesterday = daysAgoDateString(1);

const sheetFor = (fecha) => ({
  fecha,
  cocina: { estado: 'abierta', terminada_por: null, terminada_a_las: null },
  bodega: { estado: 'abierta', terminada_por: null, terminada_a_las: null },
  cortes: [{ inventory_item_id: 12, nombre: 'Lomo', unidad: 'unidad', llegadas: [] }],
});

describe('useKitchenMeatSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchKitchenMeatSheet.mockImplementation(async (date) => ({ ok: true, status: 200, data: sheetFor(date) }));
  });

  it('abre hoy y cambia a ayer', async () => {
    const { result } = renderHook(() => useKitchenMeatSheet());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(fetchKitchenMeatSheet).toHaveBeenLastCalledWith(today);
    expect(result.current.date).toBe(today);
    expect(result.current.data.cortes[0].nombre).toBe('Lomo');

    act(() => result.current.setDate(yesterday));
    await waitFor(() => expect(result.current.date).toBe(yesterday));
    expect(fetchKitchenMeatSheet).toHaveBeenLastCalledWith(yesterday);
  });

  it('una fecha fuera de hoy y ayer cae en hoy', async () => {
    const { result } = renderHook(() => useKitchenMeatSheet({ initialDate: '2026-01-05' }));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.date).toBe(today);
    expect(fetchKitchenMeatSheet).toHaveBeenLastCalledWith(today);
  });

  it('recarga la fecha abierta', async () => {
    const { result } = renderHook(() => useKitchenMeatSheet());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.reload(today);
    });

    expect(fetchKitchenMeatSheet).toHaveBeenCalledTimes(2);
    expect(result.current.error).toBeNull();
  });

  it('guarda el error del motor y deja la planilla vacía', async () => {
    fetchKitchenMeatSheet.mockResolvedValueOnce({ ok: false, status: 403, error: 'No tienes permiso para llenar la planilla de carnes.', data: null });

    const { result } = renderHook(() => useKitchenMeatSheet());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('No tienes permiso para llenar la planilla de carnes.');
    expect(result.current.data).toBeNull();
  });

  it('sin permiso no llama al motor', async () => {
    const { result } = renderHook(() => useKitchenMeatSheet({ enabled: false }));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(fetchKitchenMeatSheet).not.toHaveBeenCalled();
    expect(result.current.data).toBeNull();
  });

  it('aplica la planilla que devuelve el motor al guardar, sin pedir de nuevo', async () => {
    const { result } = renderHook(() => useKitchenMeatSheet());
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => result.current.applySheet(sheetFor(yesterday)));

    expect(result.current.data.fecha).toBe(yesterday);
    expect(fetchKitchenMeatSheet).toHaveBeenCalledTimes(1);
  });

  it('descarta la respuesta de una fecha anterior', async () => {
    fetchKitchenMeatSheet.mockImplementation((date) => new Promise((resolve) => {
      setTimeout(() => resolve({ ok: true, status: 200, data: sheetFor(date) }), date === today ? 40 : 0);
    }));

    const { result } = renderHook(() => useKitchenMeatSheet());
    act(() => result.current.setDate(yesterday));

    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60));
    });

    expect(result.current.data.fecha).toBe(yesterday);
  });
});
