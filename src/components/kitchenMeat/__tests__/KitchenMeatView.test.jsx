import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import KitchenMeatView from '../KitchenMeatView';
import { fetchKitchenMeatBoard, fetchKitchenMeatMovements, normalizeKitchenMeatBoard } from '../../../services/kitchenMeatClient';
import { fetchKitchenMeatSheet, normalizeKitchenMeatSheet } from '../../../services/kitchenMeatSheetClient';
import { todayDateString, daysAgoDateString } from '../../../services/dateStrings';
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

vi.mock('../../../services/kitchenMeatSheetClient', async () => {
  const actual = await vi.importActual('../../../services/kitchenMeatSheetClient');
  return {
    ...actual,
    fetchKitchenMeatSheet: vi.fn(),
    saveKitchenMeatCount: vi.fn(),
    finishKitchenMeatSheet: vi.fn(),
    createKitchenMeatArrival: vi.fn(),
    voidKitchenMeatArrival: vi.fn(),
  };
});

const today = todayDateString();
const yesterday = daysAgoDateString(1);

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

const rawSheet = {
  fecha: today,
  cocina: { estado: 'abierta', terminada_por: null, terminada_a_las: null },
  bodega: { estado: 'abierta', terminada_por: null, terminada_a_las: null },
  cortes: [
    {
      inventory_item_id: 12,
      grupo: 'RES',
      orden: 1,
      nombre: 'Lomo',
      unidad: 'unidad',
      ayer: { cocina: '26', bodega: '107' },
      llegadas: [{ id: 31, portions: '190', weight_kg: '56', waste_kg: null, gramos_por_porcion: null, note: null, registrado_por: 'Ana', hora: '07:12', anulada: false }],
      paso_a_cocina: '12',
      existencia: { cocina: null, bodega: null },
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

const cook = { id: 7, capabilities: { abilities: [ABILITIES.MEAT_SHEET_FILL, ABILITIES.MEAT_KITCHEN_WITHDRAW] } };
const viewer = { id: 8, capabilities: { abilities: [ABILITIES.MEAT_KITCHEN_VIEW, ABILITIES.MEAT_KITCHEN_WITHDRAW] } };
const owner = {
  id: 1,
  capabilities: {
    abilities: [ABILITIES.MEAT_KITCHEN_VIEW, ABILITIES.MEAT_KITCHEN_WITHDRAW, ABILITIES.MEAT_SHEET_FILL, ABILITIES.MEAT_KITCHEN_EXPECTED],
  },
};

const tabNames = () => screen.getAllByRole('tab').map((tab) => tab.textContent);

describe('KitchenMeatView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchKitchenMeatBoard.mockResolvedValue({ ok: true, data: normalizeKitchenMeatBoard(rawBoard) });
    fetchKitchenMeatSheet.mockResolvedValue({ ok: true, data: normalizeKitchenMeatSheet(rawSheet) });
    fetchKitchenMeatMovements.mockImplementation(async ({ page }) => movementsPage(page));
  });

  it('la cocina solo ve Planilla y no pide la tabla ni el historial', async () => {
    render(<KitchenMeatView user={cook} />);

    expect(await screen.findByRole('article', { name: 'Corte Lomo' })).toBeTruthy();
    expect(tabNames()).toEqual(['Planilla']);
    expect(fetchKitchenMeatBoard).not.toHaveBeenCalled();
    expect(fetchKitchenMeatMovements).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Llegó carne/ })).toBeTruthy();
  });

  it('la dueña ve Planilla, Control e Historial y abre en Planilla', async () => {
    render(<KitchenMeatView user={owner} />);

    await waitFor(() => expect(fetchKitchenMeatSheet).toHaveBeenCalledWith(today));
    expect(tabNames()).toEqual(['Planilla', 'Control', 'Historial']);
    expect(screen.getByRole('tab', { name: 'Planilla' })).toHaveAttribute('aria-selected', 'true');
    expect(fetchKitchenMeatBoard).not.toHaveBeenCalled();
  });

  it('salir de la planilla con existencia sin guardar pide confirmación', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<KitchenMeatView user={owner} />);
    await screen.findByRole('article', { name: 'Corte Lomo' });

    fireEvent.change(document.getElementById('sheet-count-kitchen-12'), { target: { value: '18' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Control' }));

    expect(confirmSpy).toHaveBeenCalledWith('Tienes existencia sin guardar. Si sales de la planilla se descarta lo que escribiste. ¿Salir igual?');
    expect(screen.getByRole('tab', { name: 'Planilla' })).toHaveAttribute('aria-selected', 'true');
    expect(fetchKitchenMeatBoard).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it('un aviso del dueño abre Control en esa fecha', async () => {
    render(<KitchenMeatView user={owner} initialDate="2026-11-30" />);

    await waitFor(() => expect(fetchKitchenMeatBoard).toHaveBeenCalledWith('2026-11-30'));
    expect(screen.getByRole('tab', { name: 'Control' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Fecha de la tabla')).toHaveValue('2026-11-30');
  });

  it('el mismo aviso deja a la cocina en Planilla y en hoy', async () => {
    render(<KitchenMeatView user={cook} initialDate="2026-11-30" />);

    await waitFor(() => expect(fetchKitchenMeatSheet).toHaveBeenCalledWith(today));
    expect(fetchKitchenMeatBoard).not.toHaveBeenCalled();
    expect(screen.getByRole('tab', { name: 'Planilla' })).toHaveAttribute('aria-selected', 'true');
  });

  it('sin meat.sheet.fill ni meat.kitchen.expected no carga nada y avisa del permiso', () => {
    render(<KitchenMeatView user={viewer} />);

    expect(screen.getByText('No tienes permiso para ver las carnes de cocina.')).toBeTruthy();
    expect(fetchKitchenMeatSheet).not.toHaveBeenCalled();
    expect(fetchKitchenMeatBoard).not.toHaveBeenCalled();
  });

  it('Control muestra los avisos de comandas y de platos sin receta, y la tabla con sus columnas', async () => {
    render(<KitchenMeatView user={owner} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Control' }));

    const lomo = await screen.findByRole('article', { name: 'Corte Lomo' });
    expect(screen.getByText(/Las comandas de ayer todavía no llegan de RunFood/)).toBeTruthy();
    expect(screen.getByText(/Estos platos se vendieron ayer sin receta y su carne no se restó: Lomo saltado \(2\)/)).toBeTruthy();
    expect(Array.from(lomo.querySelectorAll('dt')).map((dt) => dt.textContent))
      .toEqual(['Había ayer', 'Sacado ayer', 'Comandas ayer', 'Quedó', 'Hoy sacado', 'Ahora', 'En bodega']);
    expect(Array.from(lomo.querySelectorAll('dd')).map((dd) => dd.textContent)).toEqual(['5', '10', '-8', '6', '3', '9 unidad', '40']);
    expect(lomo).toHaveTextContent('Merma y ajustes de ayer: -1');
    expect(screen.getByRole('article', { name: 'Corte Picaña' })).toHaveTextContent('Sin carne en cocina');
  });

  it('la planilla de la cocina no muestra ninguna cifra calculada', async () => {
    render(<KitchenMeatView user={cook} />);

    expect(await screen.findByText('Lomo')).toBeTruthy();
    expect(screen.queryByText(/en bodega/i)).toBeNull();
    expect(screen.queryByText(/comandas/i)).toBeNull();
    expect(screen.getByRole('article', { name: 'Corte Lomo' })).toHaveTextContent('Ayer quedó: cocina 26 · bodega 107');
  });

  it('el historial pagina y filtra por corte con fecha, hora y usuario', async () => {
    render(<KitchenMeatView user={owner} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Historial' }));

    const first = await screen.findByText('Mario');
    expect(first.closest('li')).toHaveTextContent(formatDisplayDate(today));
    expect(first.closest('li')).toHaveTextContent('08:15');
    expect(first.closest('li')).toHaveTextContent('Retiro de carne para cocina');
    expect(fetchKitchenMeatMovements).toHaveBeenLastCalledWith({ date: today, itemId: null, page: 1 });

    fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }));
    await waitFor(() => expect(fetchKitchenMeatMovements).toHaveBeenLastCalledWith({ date: today, itemId: null, page: 2 }));

    await screen.findByRole('option', { name: 'Lomo' });
    fireEvent.change(screen.getByLabelText('Corte'), { target: { value: '12' } });
    await waitFor(() => expect(fetchKitchenMeatMovements).toHaveBeenLastCalledWith({ date: today, itemId: 12, page: 1 }));
  });

  it('la planilla cambia a ayer desde sus pastillas', async () => {
    render(<KitchenMeatView user={cook} />);
    await screen.findByText('Lomo');

    fireEvent.click(screen.getByRole('button', { name: /^Ayer/ }));

    await waitFor(() => expect(fetchKitchenMeatSheet).toHaveBeenCalledWith(yesterday));
  });

  it('con solo meat.inventory.view ve Control e Historial, sin Planilla ni botón anular', async () => {
    const viewer = {
      id: 9,
      capabilities: { role: 'lounge_staff', abilities: [ABILITIES.MEAT_INVENTORY_VIEW] },
    };

    render(<KitchenMeatView user={viewer} />);

    expect(screen.queryByRole('tab', { name: 'Planilla' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Control' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Historial' })).toBeTruthy();

    await screen.findByRole('article', { name: 'Corte Lomo' });
    expect(fetchKitchenMeatSheet).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /anular/i })).toBeNull();
  });
});
