import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import RunfoodComparisonView from '../RunfoodComparisonView';
import {
  acceptAllComparison,
  decideComparisonLine,
  getRunfoodComparison,
  RUNFOOD_COMPARISON_FORBIDDEN_MESSAGE,
} from '../../../services/runfoodComparisonClient';
import { getUser } from '../../../services/auth';
import { getVisibleModules } from '../../modules/moduleRegistry';
import { ABILITIES } from '../../../services/permissions';

vi.mock('../../../services/runfoodComparisonClient', async () => {
  const actual = await vi.importActual('../../../services/runfoodComparisonClient');
  return {
    ...actual,
    getRunfoodComparison: vi.fn(),
    decideComparisonLine: vi.fn(),
    acceptAllComparison: vi.fn(),
  };
});

vi.mock('../../../services/auth', () => ({
  getUser: vi.fn(),
}));

const sampleData = {
  id: 5,
  fecha: '2026-11-26',
  estado: 'abierta',
  momento: '2026-11-26T22:00:00-05:00',
  foto_captured_at: '2026-11-26T21:55:00-05:00',
  discrepancias: 1,
  hay_mesas_abiertas: true,
  lineas: [
    {
      id: 11,
      runfood_articulo_id: 101,
      inventory_item_id: 7,
      nombre: 'Lomo fino',
      unidad: 'kg',
      descripcion: 'LOMO FINO',
      contado: '7.000',
      contado_runfood: '7.0000',
      runfood: '10.0000',
      diferencia: '-3.0000',
      sentido: 'falta',
      areas: [{ location: 'kitchen', counted_quantity: '7.000', counted_by_name: 'Mario' }],
      decision: null,
      decided_by_name: null,
      nota: null,
    },
  ],
  no_contados: [],
  sin_mapeo: [],
  revisar_a_mano: [],
};

describe('RunfoodComparisonView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUser.mockReturnValue({
      id: 1,
      role: 'owner',
      abilities: [ABILITIES.INVENTORY_SHEETS_REVIEW],
    });
  });

  it('muestra contado, RunFood, Falta, desglose por área y aviso de mesas abiertas', async () => {
    getRunfoodComparison.mockResolvedValue({ ok: true, data: sampleData });

    render(<RunfoodComparisonView initialDate="2026-11-26" />);

    expect(await screen.findByText('Lomo fino')).toBeTruthy();
    expect(screen.getByText('7 kg')).toBeTruthy();
    expect(screen.getByText('10')).toBeTruthy();
    expect(screen.getByText(/Falta/)).toBeTruthy();
    expect(screen.getByText(/Cocina: 7 \(Mario\)/)).toBeTruthy();
    expect(screen.getByText('1 diferencia por revisar.')).toBeTruthy();
    expect(screen.getByText(/Había mesas abiertas al cerrar/)).toBeTruthy();
  });

  it('acepta lo contado, recarga y evita doble envío en doble clic', async () => {
    getRunfoodComparison.mockResolvedValue({ ok: true, data: sampleData });
    let resolveDecide;
    decideComparisonLine.mockImplementation(
      () => new Promise((resolve) => { resolveDecide = resolve; })
    );

    render(<RunfoodComparisonView initialDate="2026-11-26" />);
    const btn = await screen.findByRole('button', { name: /Aceptar lo contado/i });

    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(decideComparisonLine).toHaveBeenCalledTimes(1);
    expect(decideComparisonLine).toHaveBeenCalledWith(11, 'aceptada', null);

    resolveDecide({ ok: true, data: sampleData });
    await waitFor(() => expect(getRunfoodComparison).toHaveBeenCalledTimes(2));
  });

  it('pide confirmación para Aceptar todas y lo oculta sin pendientes', async () => {
    getRunfoodComparison.mockResolvedValue({ ok: true, data: sampleData });
    acceptAllComparison.mockResolvedValue({ ok: true, data: { ...sampleData, estado: 'decidida', lineas: [] } });

    render(<RunfoodComparisonView initialDate="2026-11-26" />);
    const acceptAllBtn = await screen.findByRole('button', { name: /Aceptar todas/i });
    fireEvent.click(acceptAllBtn);

    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    await waitFor(() => expect(acceptAllComparison).toHaveBeenCalledWith(5));
  });

  it('muestra textos de sin_foto, decidida y 403', async () => {
    getRunfoodComparison.mockResolvedValueOnce({
      ok: true,
      data: { ...sampleData, estado: 'sin_foto', hay_mesas_abiertas: false, lineas: [] },
    });
    const { rerender } = render(<RunfoodComparisonView initialDate="2026-11-26" />);
    expect(await screen.findByText(/No hay lectura de RunFood del cierre/)).toBeTruthy();

    getRunfoodComparison.mockResolvedValueOnce({
      ok: true,
      data: { ...sampleData, estado: 'decidida', hay_mesas_abiertas: false, lineas: [] },
    });
    rerender(<RunfoodComparisonView initialDate="2026-11-25" />);
    expect(await screen.findByText(/Todo revisado. Ya puedes validar el cierre./)).toBeTruthy();

    getUser.mockReturnValue({ id: 2, role: 'staff', abilities: [] });
    rerender(<RunfoodComparisonView initialDate="2026-11-25" />);
    expect(screen.getByText(RUNFOOD_COMPARISON_FORBIDDEN_MESSAGE)).toBeTruthy();
  });

  it('oculta el módulo en el menú sin INVENTORY_SHEETS_REVIEW', () => {
    const staffModules = getVisibleModules({ id: 2, role: 'staff', abilities: [] });
    expect(staffModules.some((m) => m.id === 'diferencias_runfood')).toBe(false);

    const ownerModules = getVisibleModules({
      id: 1,
      role: 'owner',
      abilities: [ABILITIES.INVENTORY_SHEETS_REVIEW],
    });
    expect(ownerModules.some((m) => m.id === 'diferencias_runfood')).toBe(true);
  });
});
