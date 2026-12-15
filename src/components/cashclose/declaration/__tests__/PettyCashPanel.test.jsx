import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PettyCashPanel from '../PettyCashPanel';
import * as cashCloseClient from '../../../../services/cashCloseClient';

describe('PettyCashPanel (Brief 74p)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('muestra las cuatro cifras y la lista del día', async () => {
    vi.spyOn(cashCloseClient, 'getPettyCashDay').mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        fecha: '2026-12-15',
        configurado: true,
        saldoAnterior: 120.5,
        ingresos: 50,
        egresos: 32.75,
        saldo: 137.75,
        movimientos: [
          { id: 9, tipo: 'egreso', detalle: 'Gas', monto: 12, registrado_por: 'Daniel', hora: '14:05', es_mio: true },
          { id: 10, tipo: 'ingreso', detalle: 'Reposición de caja chica', monto: 50, registrado_por: 'Carla', hora: '15:00', es_mio: false },
        ],
        mensaje: '',
      },
    });

    const { container } = render(<PettyCashPanel fecha="hoy" />);

    expect(await screen.findByText('Quedó de ayer')).toBeInTheDocument();
    expect(screen.getAllByText('Entró').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Salió').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Queda en caja chica')).toBeInTheDocument();
    expect(container.textContent).toContain('USD 120,50');
    expect(container.textContent).toContain('USD 50,00');
    expect(container.textContent).toContain('USD 32,75');
    expect(container.textContent).toContain('USD 137,75');
    expect(screen.getByText('Gas')).toBeInTheDocument();
    expect(screen.getByText(/Daniel · 14:05/)).toBeInTheDocument();
  });

  it('muestra el estado vacío cuando no hay movimientos', async () => {
    vi.spyOn(cashCloseClient, 'getPettyCashDay').mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        fecha: '2026-12-15',
        configurado: true,
        saldoAnterior: 100,
        ingresos: 0,
        egresos: 0,
        saldo: 100,
        movimientos: [],
        mensaje: '',
      },
    });

    render(<PettyCashPanel fecha="hoy" />);

    expect(await screen.findByText('Todavía no hay movimientos de caja chica hoy.')).toBeInTheDocument();
  });

  it('sin configurar muestra el mensaje del motor y mantiene los botones', async () => {
    vi.spyOn(cashCloseClient, 'getPettyCashDay').mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        fecha: '2026-12-15',
        configurado: false,
        saldoAnterior: null,
        ingresos: null,
        egresos: null,
        saldo: null,
        movimientos: [],
        mensaje: 'La dueña todavía no cargó el saldo inicial de caja chica.',
      },
    });

    render(<PettyCashPanel fecha="hoy" />);

    expect(await screen.findByText('La dueña todavía no cargó el saldo inicial de caja chica.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anotar reposición' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anotar gasto' })).toBeInTheDocument();
  });

  it('Anotar gasto abre el diálogo con tipo fijo y recarga al guardar', async () => {
    const getSpy = vi.spyOn(cashCloseClient, 'getPettyCashDay').mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        fecha: '2026-12-15',
        configurado: true,
        saldoAnterior: 100,
        ingresos: 0,
        egresos: 0,
        saldo: 100,
        movimientos: [],
        mensaje: '',
      },
    });
    const createSpy = vi.spyOn(cashCloseClient, 'createCashOutflow').mockResolvedValue({
      ok: true,
      status: 201,
      data: { data: { id: 1 } },
    });

    render(<PettyCashPanel fecha="hoy" />);

    await screen.findByText('Quedó de ayer');
    fireEvent.click(screen.getByRole('button', { name: 'Anotar gasto' }));

    expect(screen.queryByLabelText('Tipo')).toBeNull();
    fireEvent.change(screen.getByLabelText(/A quién/i), { target: { value: 'Gas' } });
    fireEvent.change(screen.getByLabelText('Monto (USD)'), { target: { value: '12.00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar salida' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          business_date: '2026-12-15',
          kind: 'gasto_caja_chica',
          counterparty: 'Gas',
          amount: '12.00',
        }),
        expect.any(String)
      );
      expect(getSpy).toHaveBeenCalledTimes(2);
    });
  });

  it('muestra error y Reintentar vuelve a cargar', async () => {
    const getSpy = vi.spyOn(cashCloseClient, 'getPettyCashDay')
      .mockResolvedValueOnce({ ok: false, status: 500, error: 'Error de red' })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        data: {
          fecha: '2026-12-15',
          configurado: true,
          saldoAnterior: 80,
          ingresos: 0,
          egresos: 0,
          saldo: 80,
          movimientos: [],
          mensaje: '',
        },
      });

    render(<PettyCashPanel fecha="hoy" />);

    expect(await screen.findByText('Error de red')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Quedó de ayer')).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledTimes(2);
  });
});

describe('PettyCashPanel: anular y Ayer (auditoría 74p)', () => {
  const dia = (movimientos) => ({
    ok: true,
    status: 200,
    data: { fecha: '2026-12-15', configurado: true, saldoAnterior: 100, ingresos: 0, egresos: 12, saldo: 88, movimientos, mensaje: '' },
  });
  const gasMio = { id: 9, tipo: 'egreso', detalle: 'Gas', monto: 12, registrado_por: 'Daniel', hora: '14:05', es_mio: true };
  const ajeno = { id: 10, tipo: 'ingreso', detalle: 'Reposición', monto: 50, registrado_por: 'Carla', hora: '15:00', es_mio: false };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('solo los movimientos propios tienen Anular', async () => {
    vi.spyOn(cashCloseClient, 'getPettyCashDay').mockResolvedValue(dia([gasMio, ajeno]));
    render(<PettyCashPanel fecha="hoy" />);
    await screen.findByText('Gas');
    expect(screen.getAllByRole('button', { name: /Anular/ })).toHaveLength(1);
  });

  it('con el cierre cerrado no se puede anular', async () => {
    vi.spyOn(cashCloseClient, 'getPettyCashDay').mockResolvedValue(dia([gasMio]));
    render(<PettyCashPanel fecha="hoy" isClosed />);
    await screen.findByText('Gas');
    expect(screen.queryByRole('button', { name: /Anular/ })).toBeNull();
  });

  it('anular exige motivo, llama al motor y recarga', async () => {
    const getSpy = vi.spyOn(cashCloseClient, 'getPettyCashDay').mockResolvedValue(dia([gasMio]));
    const voidSpy = vi.spyOn(cashCloseClient, 'voidCashOutflow').mockResolvedValue({ ok: true, status: 200 });
    const onChanged = vi.fn();
    render(<PettyCashPanel fecha="hoy" onChanged={onChanged} />);
    fireEvent.click(await screen.findByRole('button', { name: /Anular/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Escribe el motivo de anulación');
    expect(voidSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Motivo de anulación'), { target: { value: 'Monto equivocado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    await waitFor(() => expect(voidSpy).toHaveBeenCalledWith(9, 'Monto equivocado'));
    await waitFor(() => expect(getSpy).toHaveBeenCalledTimes(2));
    expect(onChanged).toHaveBeenCalled();
  });

  it('muestra el error del motor si no se pudo anular', async () => {
    vi.spyOn(cashCloseClient, 'getPettyCashDay').mockResolvedValue(dia([gasMio]));
    vi.spyOn(cashCloseClient, 'voidCashOutflow').mockResolvedValue({ ok: false, status: 409, error: 'El cierre de ese día ya está cerrado.' });
    render(<PettyCashPanel fecha="hoy" />);
    fireEvent.click(await screen.findByRole('button', { name: /Anular/ }));
    fireEvent.change(screen.getByLabelText('Motivo de anulación'), { target: { value: 'Duplicado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('El cierre de ese día ya está cerrado.')).toBeInTheDocument();
  });

  it('en Ayer sin movimientos habla de ayer', async () => {
    vi.spyOn(cashCloseClient, 'getPettyCashDay').mockResolvedValue(dia([]));
    render(<PettyCashPanel fecha="ayer" />);
    expect(await screen.findByText('No hubo movimientos de caja chica ayer.')).toBeInTheDocument();
  });
});
