import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import CountSheet from '../CountSheet';
import * as inventoryClient from '../../../../services/inventoryClient';
import * as inventoryCountsClient from '../../../../services/inventoryCountsClient';
import * as controlSheetsClient from '../../../../services/controlSheetsClient';

const items = [
  { id: 1, name: 'Tomate de riñón', unit: 'kg', type: 'ingredient', stock_by_location: { kitchen: 5 } },
  { id: 2, name: 'Lomo fino', unit: 'kg', type: 'ingredient', stock_by_location: { kitchen: 2 } },
  { id: 3, name: 'Cebolla paiteña', unit: 'kg', type: 'ingredient', stock_by_location: { kitchen: 3 } },
];

const sheet = (code, name, sections) => ({
  id: code === 'cocina' ? 1 : 2,
  code,
  name,
  location: 'kitchen',
  location_label: 'Cocina',
  position: code === 'cocina' ? 1 : 2,
  active: true,
  sections,
});

const baseCount = {
  id: 15,
  location: 'kitchen',
  location_label: 'Cocina',
  status: 'draft',
  lines: [],
};

describe('CountSheet con planillas (Brief 48p)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(inventoryCountsClient, 'getCount').mockResolvedValue({ ok: true, data: { data: baseCount } });
    vi.spyOn(inventoryClient, 'listInventory').mockResolvedValue({
      ok: true,
      data: { items, meta: { last_page: 1 } },
    });
  });

  it('agrupa por planilla y sección y deja Otros al final', async () => {
    vi.spyOn(controlSheetsClient, 'getControlSheets').mockResolvedValue({
      ok: true,
      data: [sheet('cocina', 'Cocina', [
        { name: 'Salsas', items: [{ item_id: 1 }] },
        { name: 'Carnes', items: [{ item_id: 2 }] },
      ])],
    });

    render(<CountSheet countId={15} onBack={vi.fn()} onAppliedComplete={vi.fn()} />);

    await waitFor(() => expect(screen.getByText('Salsas')).toBeInTheDocument());
    expect(screen.getByText('Carnes')).toBeInTheDocument();
    expect(screen.getByText('Otros')).toBeInTheDocument();
    expect(screen.getByLabelText('Tomate de riñón')).toBeInTheDocument();
    expect(screen.getByLabelText('Lomo fino')).toBeInTheDocument();
    expect(screen.getByLabelText('Cebolla paiteña')).toBeInTheDocument();
  });

  it('si la llamada de planillas falla, muestra la lista sin agrupar y deja contar', async () => {
    vi.spyOn(controlSheetsClient, 'getControlSheets').mockResolvedValue({
      ok: false,
      status: 500,
      error: 'Error del servidor',
    });

    render(<CountSheet countId={15} onBack={vi.fn()} onAppliedComplete={vi.fn()} />);

    await waitFor(() => expect(screen.getByLabelText('Tomate de riñón')).toBeInTheDocument());
    expect(screen.queryByText('Salsas')).not.toBeInTheDocument();
    expect(screen.queryByText('Otros')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Cebolla paiteña'), { target: { value: '2' } });
    expect(screen.getByLabelText('Cebolla paiteña')).toHaveValue('2');
  });

  it('el selector cambia de planilla cuando el área tiene más de una', async () => {
    vi.spyOn(controlSheetsClient, 'getControlSheets').mockResolvedValue({
      ok: true,
      data: [
        sheet('cocina', 'Cocina', [{ name: 'Salsas', items: [{ item_id: 1 }] }]),
        sheet('proteinas_cocina', 'Proteínas en cocina', [{ name: 'Carnes', items: [{ item_id: 2 }] }]),
      ],
    });

    render(<CountSheet countId={15} onBack={vi.fn()} onAppliedComplete={vi.fn()} />);

    await waitFor(() => expect(screen.getByLabelText('Planilla')).toBeInTheDocument());
    expect(screen.getByText('Tomate de riñón')).toBeInTheDocument();
    expect(screen.queryByText('Lomo fino')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Planilla'), { target: { value: 'proteinas_cocina' } });

    await waitFor(() => expect(screen.getByText('Lomo fino')).toBeInTheDocument());
    expect(screen.queryByText('Tomate de riñón')).not.toBeInTheDocument();
    expect(screen.getByText('Carnes')).toBeInTheDocument();
  });

  it('la busqueda mira todas las planillas y al borrarla vuelve a la elegida', async () => {
    vi.spyOn(controlSheetsClient, 'getControlSheets').mockResolvedValue({
      ok: true,
      data: [
        sheet('cocina', 'Cocina', [{ name: 'Salsas', items: [{ item_id: 1 }] }]),
        sheet('proteinas_cocina', 'Proteínas en cocina', [{ name: 'Carnes', items: [{ item_id: 2 }] }]),
      ],
    });

    render(<CountSheet countId={15} onBack={vi.fn()} onAppliedComplete={vi.fn()} />);

    await waitFor(() => expect(screen.getByText('Tomate de riñón')).toBeInTheDocument());
    expect(screen.queryByText('Lomo fino')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar insumo'), { target: { value: 'lomo' } });

    await waitFor(() => expect(screen.getByText('Lomo fino')).toBeInTheDocument());
    expect(screen.queryByText('Tomate de riñón')).not.toBeInTheDocument();
    expect(screen.getByText('Proteínas en cocina')).toBeInTheDocument();
    expect(screen.queryByLabelText('Planilla')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar insumo'), { target: { value: '' } });

    await waitFor(() => expect(screen.getByText('Tomate de riñón')).toBeInTheDocument());
    expect(screen.queryByText('Lomo fino')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Planilla')).toBeInTheDocument();
  });

  it('el selector avisa cuantos productos faltan por planilla', async () => {
    vi.spyOn(controlSheetsClient, 'getControlSheets').mockResolvedValue({
      ok: true,
      data: [
        sheet('cocina', 'Cocina', [{ name: 'Salsas', items: [{ item_id: 1 }] }]),
        sheet('proteinas_cocina', 'Proteínas en cocina', [{ name: 'Carnes', items: [{ item_id: 2 }] }]),
      ],
    });

    render(<CountSheet countId={15} onBack={vi.fn()} onAppliedComplete={vi.fn()} />);

    await waitFor(() => expect(screen.getByLabelText('Planilla')).toBeInTheDocument());
    const options = within(screen.getByLabelText('Planilla')).getAllByRole('option');
    expect(options[0]).toHaveTextContent('Cocina (1 sin contar)');
    expect(options[1]).toHaveTextContent('Proteínas en cocina (1 sin contar)');

    fireEvent.change(screen.getByLabelText('Tomate de riñón'), { target: { value: '4' } });

    await waitFor(() => expect(screen.getByRole('option', { name: 'Cocina' })).toBeInTheDocument());
    expect(screen.getByRole('option', { name: 'Proteínas en cocina (1 sin contar)' })).toBeInTheDocument();
  });
});
