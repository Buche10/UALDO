import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MovementModal from '../MovementModal';
import * as inventoryClient from '../../../services/inventoryClient';

const item = { id: 42, name: 'Harina', unit: 'kg', current_stock: '15.000' };

describe('MovementModal con ingresos (Brief 63p)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('una entrada que queda como ingreso (202) dice que está pendiente de aprobación', async () => {
    vi.spyOn(inventoryClient, 'registerMovement').mockResolvedValue({
      ok: true,
      status: 202,
      data: { status: 'pending_approval', data: { id: 9, status: 'pendiente', version: 1 } },
    });
    const onMovementRegistered = vi.fn();
    const onClose = vi.fn();
    render(<MovementModal isOpen={true} item={item} onClose={onClose} onMovementRegistered={onMovementRegistered} />);

    fireEvent.change(screen.getByLabelText(/Cantidad/i), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: /^Registrar$/i }));

    await waitFor(() => expect(onMovementRegistered).toHaveBeenCalledWith({
      success: true,
      message: 'Lo anoté como ingreso; queda pendiente de aprobación de la dueña.',
      item: undefined,
    }));
    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByText('Movimiento registrado con éxito.')).toBeNull();
  });

  it('una entrada normal (201) sigue diciendo movimiento registrado', async () => {
    vi.spyOn(inventoryClient, 'registerMovement').mockResolvedValue({
      ok: true,
      status: 201,
      data: { item: { id: 42 } },
    });
    const onMovementRegistered = vi.fn();
    render(<MovementModal isOpen={true} item={item} onClose={vi.fn()} onMovementRegistered={onMovementRegistered} />);

    fireEvent.change(screen.getByLabelText(/Cantidad/i), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: /^Registrar$/i }));

    await waitFor(() => expect(onMovementRegistered).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      message: 'Movimiento registrado con éxito.',
      item: { id: 42 },
    })));
  });

  it('un 403 muestra el mensaje del motor', async () => {
    vi.spyOn(inventoryClient, 'registerMovement').mockResolvedValue({
      ok: false,
      status: 403,
      error: 'Los conteos se hacen en el cierre del día y los ajustes los hace la dueña.',
      data: { message: 'Los conteos se hacen en el cierre del día y los ajustes los hace la dueña.' },
    });
    render(<MovementModal isOpen={true} item={item} onClose={vi.fn()} onMovementRegistered={vi.fn()} />);

    fireEvent.change(screen.getByLabelText(/Cantidad/i), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: /^Registrar$/i }));

    expect(await screen.findByText('Los conteos se hacen en el cierre del día y los ajustes los hace la dueña.')).toBeInTheDocument();
  });
});
