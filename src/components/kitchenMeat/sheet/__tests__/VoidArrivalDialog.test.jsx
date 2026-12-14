import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import VoidArrivalDialog from '../VoidArrivalDialog';
import { voidKitchenMeatArrival } from '../../../../services/kitchenMeatSheetClient';

vi.mock('../../../../services/kitchenMeatSheetClient', async () => {
  const actual = await vi.importActual('../../../../services/kitchenMeatSheetClient');
  return { ...actual, voidKitchenMeatArrival: vi.fn() };
});

const arrival = { id: 31, portions: { texto: '190', valor: 190 }, hora: '07:12', anulada: false };
const cut = { inventory_item_id: 12, nombre: 'Lomo', unidad: 'unidad' };

const open = () => {
  const props = { arrival, cut, onClose: vi.fn(), onSuccess: vi.fn() };
  render(<VoidArrivalDialog {...props} />);
  return props;
};

describe('VoidArrivalDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    voidKitchenMeatArrival.mockResolvedValue({ ok: true, status: 200, data: { id: 31, anulada: true } });
  });

  it('no anula sin motivo', () => {
    open();

    fireEvent.click(screen.getByRole('button', { name: 'Anular llegada' }));

    expect(screen.getByText('Escribe un motivo de al menos 3 caracteres.')).toBeTruthy();
    expect(voidKitchenMeatArrival).not.toHaveBeenCalled();
  });

  it('envía el motivo recortado y avisa con el corte', async () => {
    const props = open();

    fireEvent.change(screen.getByLabelText(/Motivo/), { target: { value: '  se contó dos veces  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anular llegada' }));

    await waitFor(() => expect(voidKitchenMeatArrival).toHaveBeenCalledWith({ id: 31, reason: 'se contó dos veces' }));
    expect(props.onSuccess).toHaveBeenCalledWith('Llegada anulada: 190 Lomo.');
  });

  it('muestra el 409 del motor y deja el diálogo abierto', async () => {
    voidKitchenMeatArrival.mockResolvedValueOnce({
      ok: false,
      status: 409,
      error: 'Esas porciones ya se movieron de bodega. Corrige con el conteo del cierre.',
    });
    const props = open();

    fireEvent.change(screen.getByLabelText(/Motivo/), { target: { value: 'se contó dos veces' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anular llegada' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Esas porciones ya se movieron de bodega.');
    expect(props.onSuccess).not.toHaveBeenCalled();
  });

  it('un error lanzado por el cliente se muestra y libera el botón (Brief 71p_fix)', async () => {
    voidKitchenMeatArrival.mockRejectedValueOnce(new Error('El identificador de la llegada no es válido.'));
    open();
    fireEvent.change(screen.getByLabelText(/Motivo/), { target: { value: 'Se contó dos veces' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anular llegada' }));

    expect(await screen.findByText('El identificador de la llegada no es válido.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Anular llegada' }).disabled).toBe(false);
  });

  it('se monta en document.body por encima de la barra inferior', () => {
    open();

    const backdrop = screen.getByRole('dialog').parentElement;
    expect(backdrop.parentElement).toBe(document.body);
    expect(Number(backdrop.style.zIndex)).toBeGreaterThan(100);
  });

  it('nombró la llegada que se va a anular', () => {
    open();

    expect(screen.getByRole('dialog', { name: 'Anular llegada' })).toHaveTextContent('190 Lomo · anotado a las 07:12');
  });
});
