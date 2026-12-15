import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CashOutflowsSection from '../CashOutflowsSection';
import * as cashCloseClient from '../../../../services/cashCloseClient';

describe('CashOutflowsSection (Brief 72p)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('muestra mensaje vacío cuando no hay salidas', () => {
    render(<CashOutflowsSection salidas={[]} fecha="2026-12-14" isClosed={false} onChanged={vi.fn()} />);
    expect(screen.getByText('Lo que salió de la caja hoy')).toBeInTheDocument();
    expect(screen.getByText('No registraste salidas de caja hoy.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Agregar salida/i })).toBeInTheDocument();
  });

  it('muestra Anular solo en las salidas propias con el cierre abierto', async () => {
    const voidSpy = vi.spyOn(cashCloseClient, 'voidCashOutflow').mockResolvedValue({ ok: true, status: 200 });
    const onChanged = vi.fn();

    render(
      <CashOutflowsSection
        salidas={[
          { id: 1, tipo: 'pago_efectivo', etiqueta: 'pago en efectivo', a_quien: 'Hielo', monto: 40, nota: '', registrado_por: 'Carlos', hora: '21:10', es_mio: true },
          { id: 2, tipo: 'deposito', etiqueta: 'depósito', a_quien: '', monto: 100, nota: '', registrado_por: 'Ana', hora: '21:20', es_mio: false },
        ]}
        fecha="2026-12-14"
        isClosed={false}
        onChanged={onChanged}
      />
    );

    const voidButtons = screen.getAllByRole('button', { name: /Anular/i });
    expect(voidButtons).toHaveLength(1);

    fireEvent.click(voidButtons[0]);
    fireEvent.change(screen.getByPlaceholderText('Motivo de anulación'), { target: { value: 'Error' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    await waitFor(() => {
      expect(voidSpy).toHaveBeenCalledWith(1, 'Error');
      expect(onChanged).toHaveBeenCalled();
    });
  });

  it('pide el motivo: no anula con el campo vacío o de 2 caracteres (Brief 72p_fix)', async () => {
    const voidSpy = vi.spyOn(cashCloseClient, 'voidCashOutflow').mockResolvedValue({ ok: true, status: 200 });

    render(
      <CashOutflowsSection
        salidas={[
          { id: 1, tipo: 'pago_efectivo', etiqueta: 'pago en efectivo', a_quien: 'Hielo', monto: 40, nota: '', registrado_por: 'Carlos', hora: '21:10', es_mio: true },
        ]}
        fecha="2026-12-14"
        isClosed={false}
        onChanged={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Anular/i }));
    const confirmar = screen.getByRole('button', { name: 'Confirmar' });

    // Sin motivo
    fireEvent.click(confirmar);
    expect(screen.getByText('Escribe el motivo de anulación (entre 3 y 200 caracteres).')).toBeInTheDocument();
    expect(voidSpy).not.toHaveBeenCalled();

    // Motivo de 2 caracteres
    fireEvent.change(screen.getByPlaceholderText('Motivo de anulación'), { target: { value: 'ab' } });
    fireEvent.click(confirmar);
    expect(screen.getByText('Escribe el motivo de anulación (entre 3 y 200 caracteres).')).toBeInTheDocument();
    expect(voidSpy).not.toHaveBeenCalled();

    // Con 3 caracteres si anula
    fireEvent.change(screen.getByPlaceholderText('Motivo de anulación'), { target: { value: 'Mal' } });
    fireEvent.click(confirmar);
    await waitFor(() => expect(voidSpy).toHaveBeenCalledWith(1, 'Mal'));
  });

  it('no deja el campo con un texto por defecto al abrir la confirmación', () => {
    render(
      <CashOutflowsSection
        salidas={[
          { id: 1, tipo: 'pago_efectivo', etiqueta: 'pago en efectivo', a_quien: 'Hielo', monto: 40, nota: '', registrado_por: 'Carlos', hora: '21:10', es_mio: true },
        ]}
        fecha="2026-12-14"
        isClosed={false}
        onChanged={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Anular/i }));
    expect(screen.getByPlaceholderText('Motivo de anulación').value).toBe('');
    expect(screen.queryByText('Anulado por el jefe de salón')).not.toBeInTheDocument();
  });

  it('muestra el error lanzado por el cliente y libera el botón de anular', async () => {
    vi.spyOn(cashCloseClient, 'voidCashOutflow').mockRejectedValue(new Error('red caido'));
    const onChanged = vi.fn();

    render(
      <CashOutflowsSection
        salidas={[
          { id: 1, tipo: 'pago_efectivo', etiqueta: 'pago en efectivo', a_quien: 'Hielo', monto: 40, nota: '', registrado_por: 'Carlos', hora: '21:10', es_mio: true },
        ]}
        fecha="2026-12-14"
        isClosed={false}
        onChanged={onChanged}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Anular/i }));
    fireEvent.change(screen.getByPlaceholderText('Motivo de anulación'), { target: { value: 'Conté mal' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    await waitFor(() => {
      expect(screen.getByText('No se pudo anular la salida. Intenta de nuevo.')).toBeInTheDocument();
    });

    const confirmar = screen.getByRole('button', { name: 'Confirmar' });
    expect(confirmar).not.toBeDisabled();
    expect(confirmar.textContent).toBe('Confirmar');
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('es solo lectura cuando el cierre está cerrado o en revisión', () => {
    render(
      <CashOutflowsSection
        salidas={[
          { id: 1, tipo: 'pago_efectivo', etiqueta: 'pago en efectivo', a_quien: 'Hielo', monto: 40, nota: '', registrado_por: 'Carlos', hora: '21:10', es_mio: true },
        ]}
        fecha="2026-12-14"
        isClosed
        onChanged={vi.fn()}
      />
    );

    expect(screen.queryByRole('button', { name: /Agregar salida/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Anular/i })).not.toBeInTheDocument();
  });
});
