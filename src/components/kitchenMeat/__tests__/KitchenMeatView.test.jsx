import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import KitchenMeatView from '../KitchenMeatView';
import { fetchKitchenMeatBoard, fetchKitchenMeatMovements, normalizeKitchenMeatBoard } from '../../../services/kitchenMeatClient';
import { todayDateString } from '../../../services/dateStrings';
import { ABILITIES } from '../../../services/permissions';
import { formatDisplayDate } from '../kitchenMeatHelpers';

vi.mock('../../../services/kitchenMeatClient', async () => {
  const actual = await vi.importActual('../../../services/kitchenMeatClient');
  return {
    ...actual,
    fetchKitchenMeatBoard: vi.fn(),
    fetchKitchenMeatMovements: vi.fn(),
  };
});

const today = todayDateString();

const rawBoard = {
  fecha: today,
  ayer: '2026-11-29',
  comandas_listas: false,
  sin_receta: [{ descripcion: 'Lomo saltado', cantidad: '2.000' }],
  cortes: [
    {
      inventory_item_id: 12,
      nombre: 'Lomo',
      unidad: 'unidad',
      habia_ayer: '5.000',
      sacado_de_bodega_ayer: '10.000',
      comandas_ayer: '8.000',
      otros_ayer: '-1.000',
      quedo_ayer: '6.000',
      sacado_hoy: '3.000',
      ahora: '9.000',
      en_bodega: '40.000',
    },
    {
      inventory_item_id: 13,
      nombre: 'Picaña',
      unidad: 'unidad',
      habia_ayer: '4.000',
      sacado_de_bodega_ayer: '0.000',
      comandas_ayer: '4.000',
      otros_ayer: '0.000',
      quedo_ayer: '0.000',
      sacado_hoy: '0.000',
      ahora: '0.000',
      en_bodega: '12.000',
    },
  ],
};

const movementsPage = (page) => ({
  ok: true,
  status: 200,
  data: {
    data: [
      {
        id: page * 10 + 1,
        fecha: today,
        hora: '08:15',
        usuario: 'Mario',
        corte: 'Lomo',
        tipo: 'Sacado de bodega',
        cantidad: '10.000',
        lote: 'L1',
        motivo: 'Retiro de carne para cocina',
      },
    ],
    meta: { current_page: page, last_page: 2 },
  },
});

const cook = { id: 7, capabilities: { abilities: [ABILITIES.MEAT_KITCHEN_VIEW, ABILITIES.MEAT_KITCHEN_WITHDRAW] } };
const viewer = { id: 8, capabilities: { abilities: [ABILITIES.MEAT_KITCHEN_VIEW] } };

describe('KitchenMeatView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchKitchenMeatBoard.mockResolvedValue({ ok: true, data: normalizeKitchenMeatBoard(rawBoard) });
    fetchKitchenMeatMovements.mockImplementation(async ({ page }) => movementsPage(page));
  });

  it('muestra los avisos de comandas y de platos sin receta, y la tabla con sus columnas', async () => {
    render(<KitchenMeatView user={cook} />);

    expect(await screen.findByText('Lomo')).toBeTruthy();
    expect(screen.getByText(/Las comandas de ayer todavía no llegan de RunFood/)).toBeTruthy();
    expect(screen.getByText(/Estos platos se vendieron ayer sin receta y su carne no se restó: Lomo saltado \(2\)/)).toBeTruthy();

    const lomo = screen.getByRole('article', { name: 'Corte Lomo' });
    expect(Array.from(lomo.querySelectorAll('dt')).map((dt) => dt.textContent))
      .toEqual(['Había ayer', 'Sacado ayer', 'Comandas ayer', 'Quedó', 'Hoy sacado', 'Ahora', 'En bodega']);
    expect(Array.from(lomo.querySelectorAll('dd')).map((dd) => dd.textContent)).toEqual(['5', '10', '-8', '6', '3', '9 unidad', '40']);
    expect(lomo).toHaveTextContent('Merma y ajustes de ayer: -1');
    expect(lomo).not.toHaveTextContent('Sin carne en cocina');
  });

  it('marca Sin carne en cocina cuando ahora es 0 o menos', async () => {
    render(<KitchenMeatView user={viewer} />);

    const picana = await screen.findByRole('article', { name: 'Corte Picaña' });
    expect(picana).toHaveTextContent('Sin carne en cocina');
  });

  it('sin meat.kitchen.withdraw no aparece Sacar de bodega', async () => {
    render(<KitchenMeatView user={viewer} />);
    await screen.findByText('Lomo');

    expect(screen.queryByRole('button', { name: /Sacar de bodega/ })).toBeNull();
  });

  it('sin meat.kitchen.view no carga nada y avisa del permiso', () => {
    render(<KitchenMeatView user={{ id: 9, capabilities: { abilities: [] } }} />);

    expect(screen.getByText('No tienes permiso para ver las carnes de cocina.')).toBeTruthy();
    expect(fetchKitchenMeatBoard).not.toHaveBeenCalled();
  });

  it('una fecha inicial inválida abre hoy', async () => {
    render(<KitchenMeatView user={viewer} initialDate="31-12-2026" />);
    await screen.findByText('Lomo');

    expect(fetchKitchenMeatBoard).toHaveBeenCalledWith(today);
    expect(screen.getByLabelText('Fecha de la tabla')).toHaveValue(today);
  });

  it('el historial pagina y filtra por corte con fecha, hora y usuario', async () => {
    render(<KitchenMeatView user={viewer} />);
    await screen.findByText('Lomo');

    fireEvent.click(screen.getByRole('tab', { name: 'Historial' }));

    const first = await screen.findByText('Mario');
    expect(first.closest('li')).toHaveTextContent(formatDisplayDate(today));
    expect(first.closest('li')).toHaveTextContent('08:15');
    expect(first.closest('li')).toHaveTextContent('Retiro de carne para cocina');
    expect(fetchKitchenMeatMovements).toHaveBeenLastCalledWith({ date: today, itemId: null, page: 1 });

    fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }));
    await waitFor(() => expect(fetchKitchenMeatMovements).toHaveBeenLastCalledWith({ date: today, itemId: null, page: 2 }));

    fireEvent.change(screen.getByLabelText('Corte'), { target: { value: '12' } });
    await waitFor(() => expect(fetchKitchenMeatMovements).toHaveBeenLastCalledWith({ date: today, itemId: 12, page: 1 }));
  });
});
