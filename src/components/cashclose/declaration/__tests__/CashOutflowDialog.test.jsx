import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CashOutflowDialog from '../CashOutflowDialog';
import * as cashCloseClient from '../../../../services/cashCloseClient';

describe('CashOutflowDialog (Brief 72p)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('se monta en document.body por encima de la barra inferior', () => {
    render(<CashOutflowDialog fecha="2026-12-14" onClose={vi.fn()} onSaved={vi.fn()} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog.parentElement).toBe(document.body);
    expect(Number(dialog.style.zIndex)).toBeGreaterThan(100);
  });

  it('muestra errores 422 en su campo y reutiliza el mismo client_uuid en un reintento', async () => {
    const createSpy = vi
      .spyOn(cashCloseClient, 'createCashOutflow')
      .mockResolvedValueOnce({
        ok: false,
        status: 422,
        error: 'Datos inválidos',
        data: {
          errors: {
            counterparty: ['La contraparte es obligatoria.'],
          },
        },
      })
      .mockResolvedValueOnce({ ok: true, status: 201, data: {} });

    const onSaved = vi.fn();
    const onClose = vi.fn();

    render(<CashOutflowDialog fecha="2026-12-14" onClose={onClose} onSaved={onSaved} />);

    fireEvent.change(screen.getByLabelText(/Monto/i), { target: { value: '25.00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar salida' }));

    await waitFor(() => {
      expect(screen.getByText('La contraparte es obligatoria.')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/A quién/i), { target: { value: 'Hielo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar salida' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(2);
      expect(createSpy.mock.calls[0][1]).toBe(createSpy.mock.calls[1][1]);
      expect(onSaved).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('muestra el error lanzado por el cliente y libera el botón de guardar', async () => {
    const createSpy = vi
      .spyOn(cashCloseClient, 'createCashOutflow')
      .mockRejectedValue(new Error('red caido'));

    const onSaved = vi.fn();
    const onClose = vi.fn();

    render(<CashOutflowDialog fecha="2026-12-14" onClose={onClose} onSaved={onSaved} />);

    fireEvent.change(screen.getByLabelText(/Monto/i), { target: { value: '25.00' } });
    fireEvent.change(screen.getByLabelText(/A quién/i), { target: { value: 'Hielo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar salida' }));

    await waitFor(() => {
      expect(screen.getByText('No se pudo registrar la salida. Intenta de nuevo.')).toBeInTheDocument();
    });

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    // El botón vuelve a estar disponible después del fallo
    const guardar = screen.getByRole('button', { name: 'Guardar salida' });
    expect(guardar).not.toBeDisabled();
  });
});
