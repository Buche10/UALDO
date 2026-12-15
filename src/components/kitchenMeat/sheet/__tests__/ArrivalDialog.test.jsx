import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ArrivalDialog from '../ArrivalDialog';
import { createKitchenMeatArrival, normalizeKitchenMeatSheet } from '../../../../services/kitchenMeatSheetClient';

vi.mock('../../../../services/kitchenMeatSheetClient', async () => {
  const actual = await vi.importActual('../../../../services/kitchenMeatSheetClient');
  return { ...actual, createKitchenMeatArrival: vi.fn() };
});

const sheet = normalizeKitchenMeatSheet({
  fecha: '2026-12-15',
  cortes: [
    { inventory_item_id: 12, grupo: 'RES', orden: 1, nombre: 'Lomo', unidad: 'unidad', llegadas: [] },
    { inventory_item_id: 15, grupo: 'CERDO', orden: 1, nombre: 'Pernil', unidad: 'kg', llegadas: [] },
  ],
});

const open = (overrides = {}) => {
  const props = { cortes: sheet.cortes, onClose: vi.fn(), onSuccess: vi.fn(), ...overrides };
  render(<ArrivalDialog {...props} />);
  return props;
};

const pick = (name) => {
  fireEvent.change(screen.getByLabelText('Corte'), { target: { value: name === 'Lomo' ? '12' : '15' } });
};

describe('ArrivalDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createKitchenMeatArrival.mockResolvedValue({ ok: true, status: 201, data: { id: 31, portions: { texto: '190', valor: 190 } } });
  });

  it('exige el corte y las porciones antes de llamar al motor', () => {
    open();

    fireEvent.click(screen.getByRole('button', { name: 'Registrar llegada' }));
    expect(screen.getByText('Elige el corte que llegó.')).toBeTruthy();
    expect(screen.getByText('Las porciones: escribe el número.')).toBeTruthy();
    expect(createKitchenMeatArrival).not.toHaveBeenCalled();
  });

  it('la etiqueta de las porciones sigue la unidad del corte', () => {
    open();

    pick('Lomo');
    expect(screen.getByLabelText('Cuántas porciones salieron')).toBeTruthy();

    pick('Pernil');
    expect(screen.getByLabelText('Cuántos kg')).toBeTruthy();
  });

  it('en un corte en unidad solo acepta enteros', () => {
    open();
    pick('Lomo');

    fireEvent.change(screen.getByLabelText('Cuántas porciones salieron'), { target: { value: '2,5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar llegada' }));

    expect(screen.getByText('Las porciones: solo números enteros.')).toBeTruthy();
    expect(createKitchenMeatArrival).not.toHaveBeenCalled();
  });

  it('muestra en vivo los gramos por porción de lo que escribe la cocina', () => {
    open();
    pick('Lomo');

    fireEvent.change(screen.getByLabelText('Cuántas porciones salieron'), { target: { value: '190' } });
    expect(screen.queryByText(/Sale a unos/)).toBeNull();

    fireEvent.change(screen.getByLabelText('Peso en kg (opcional)'), { target: { value: '56' } });
    expect(screen.getByText('Sale a unos 295 g por porción')).toBeTruthy();
  });

  it('envía la llegada con coma pasada a punto y avisa con el corte', async () => {
    const props = open();
    pick('Lomo');

    fireEvent.change(screen.getByLabelText('Cuántas porciones salieron'), { target: { value: '190' } });
    fireEvent.change(screen.getByLabelText('Peso en kg (opcional)'), { target: { value: '56' } });
    fireEvent.change(screen.getByLabelText(/Merma en kg/), { target: { value: '1,2' } });
    fireEvent.change(screen.getByLabelText(/Nota \(opcional/), { target: { value: 'Vino con hueso' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar llegada' }));

    await waitFor(() => expect(createKitchenMeatArrival).toHaveBeenCalledTimes(1));
    expect(createKitchenMeatArrival.mock.calls[0][0]).toMatchObject({
      inventoryItemId: 12,
      portions: '190',
      weightKg: '56',
      wasteKg: '1,2',
      note: 'Vino con hueso',
    });
    expect(typeof createKitchenMeatArrival.mock.calls[0][0].clientUuid).toBe('string');
    await waitFor(() => expect(props.onSuccess).toHaveBeenCalledWith('Llegada registrada: 190 Lomo.'));
  });

  it('reintenta el mismo envío con el mismo client_uuid', async () => {
    createKitchenMeatArrival
      .mockResolvedValueOnce({ ok: false, status: 409, error: 'No se pudo registrar la llegada. Vuelve a intentarlo.' })
      .mockResolvedValueOnce({ ok: true, status: 201, data: { id: 31, portions: { texto: '190', valor: 190 } } });
    open();
    pick('Lomo');

    fireEvent.change(screen.getByLabelText('Cuántas porciones salieron'), { target: { value: '190' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar llegada' }));
    await waitFor(() => expect(createKitchenMeatArrival).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: 'Registrar llegada' }));
    await waitFor(() => expect(createKitchenMeatArrival).toHaveBeenCalledTimes(2));

    const [first, second] = createKitchenMeatArrival.mock.calls;
    expect(first[0].clientUuid).toBe(second[0].clientUuid);
  });

  it('un cambio de campos abre un intento nuevo con otro uuid', async () => {
    open();
    pick('Lomo');

    fireEvent.change(screen.getByLabelText('Cuántas porciones salieron'), { target: { value: '190' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar llegada' }));
    await waitFor(() => expect(createKitchenMeatArrival).toHaveBeenCalledTimes(1));
    const firstUuid = createKitchenMeatArrival.mock.calls[0][0].clientUuid;

    fireEvent.change(screen.getByLabelText('Cuántas porciones salieron'), { target: { value: '180' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar llegada' }));
    await waitFor(() => expect(createKitchenMeatArrival).toHaveBeenCalledTimes(2));

    expect(createKitchenMeatArrival.mock.calls[1][0].clientUuid).not.toBe(firstUuid);
  });

  it('muestra en su campo el error 422 del motor', async () => {
    createKitchenMeatArrival.mockResolvedValueOnce({
      ok: false,
      status: 422,
      error: 'Las porciones de un corte en unidad son enteras.',
      data: { message: '...', errors: { portions: ['Las porciones de un corte en unidad son enteras.'] } },
    });
    open();
    pick('Lomo');

    fireEvent.change(screen.getByLabelText('Cuántas porciones salieron'), { target: { value: '190' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar llegada' }));

    expect(await screen.findByText('Las porciones de un corte en unidad son enteras.')).toBeTruthy();
  });

  it('se monta en document.body por encima de la barra inferior (Brief 71p_fix)', () => {
    open();

    const dialog = screen.getByRole('dialog');
    const backdrop = dialog.parentElement;
    expect(backdrop.parentElement).toBe(document.body);
    expect(Number(backdrop.style.zIndex)).toBeGreaterThan(100);
  });

  it('un error lanzado por el cliente se muestra y libera el botón', async () => {
    createKitchenMeatArrival.mockRejectedValueOnce(new Error('Las porciones deben ser mayores que cero y hasta 2000.'));
    open();
    pick('Lomo');
    fireEvent.change(screen.getByLabelText('Cuántas porciones salieron'), { target: { value: '190' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar llegada' }));

    expect(await screen.findByText('Las porciones deben ser mayores que cero y hasta 2000.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Registrar llegada' }).disabled).toBe(false);
  });

  it('cierra con el botón de cerrar', () => {
    const props = open();

    fireEvent.click(screen.getByLabelText('Cerrar'));
    expect(props.onClose).toHaveBeenCalled();
  });
});
