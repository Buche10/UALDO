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
