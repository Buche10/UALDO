import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import ControlSheetsView from '../ControlSheetsView';
import * as controlSheetsClient from '../../../services/controlSheetsClient';
import * as activityClient from '../../../services/activityClient';
import { setStoredUser } from '../../../services/apiClient';

const owner = { id: 1, capabilities: { role: 'owner', abilities: ['inventory.sheets.review'] } };

const item = (overrides) => ({
  item_id: 1,
  name: 'Tomate',
  unit: 'kg',
  estado: 'anotado',
  ingreso: '2.000',
  anotado: '5.000',
  sistema: '4.000',
  diferencia: '1.000',
  anotado_por: 'Luis',
  anotado_a: '10:32',
  correcciones: 0,
  sin_detalle_por_linea: false,
  ...overrides,
});

const sheetReport = (overrides = {}) => ({
  sheet: { code: 'cocina', name: 'Cocina', location: 'kitchen', location_label: 'Cocina' },
  close: {
    count_id: 8,
    status: 'submitted',
    area_con_cierre: true,
    submitted_by: 'Ana',
    validated_by: null,
    sin_detalle_por_linea: false,
  },
  sections: [{ name: 'Salsas', items: [item({ correcciones: 2 })] }],
  anotados_count: 1,
  sin_anotar_count: 0,
  sin_anotar: [],
  no_pedidos_count: 0,
  no_pedidos: [],
  desconocidos_count: 0,
  correcciones: [],
  correcciones_count: 0,
  ...overrides,
});

const fullReport = {
  date: '2026-11-24',
  sheets: [
    sheetReport({
      sections: [{
        name: 'Salsas',
        items: [
          item({ correcciones: 2 }),
          item({ item_id: 2, name: 'Cebolla', estado: 'falto', ingreso: null, anotado: null, sistema: null, diferencia: null, anotado_por: null, anotado_a: null }),
          item({ item_id: 3, name: 'Perejil', estado: 'no_pedido', ingreso: null, anotado: null, sistema: null, diferencia: null, anotado_por: null, anotado_a: null }),
        ],
      }],
      sin_anotar_count: 1,
      sin_anotar: [{ item_id: 2, name: 'Cebolla', section: 'Salsas' }],
      no_pedidos_count: 1,
      no_pedidos: [{ item_id: 3, name: 'Perejil', section: 'Salsas' }],
    }),
    sheetReport({
      sheet: { code: 'proteinas_bodega', name: 'Proteínas en bodega', location: 'warehouse', location_label: 'Bodega' },
      close: { count_id: null, status: 'sin_cierre_configurado', area_con_cierre: false, submitted_by: null, validated_by: null, sin_detalle_por_linea: false },
      sections: [{ name: 'Cortes', items: [item({ item_id: 9, name: 'Lomo', estado: 'no_pedido', anotado: null, sistema: null, diferencia: null, anotado_por: null, anotado_a: null })] }],
      anotados_count: 0,
      sin_anotar_count: 0,
      sin_anotar: [],
      no_pedidos_count: 1,
      no_pedidos: [{ item_id: 9, name: 'Lomo', section: 'Cortes' }],
    }),
  ],
};

describe('ControlSheetsView (Brief 48p, vuelta 1)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setStoredUser(owner);
    vi.spyOn(controlSheetsClient, 'getSheetDay').mockResolvedValue({ ok: true, data: fullReport });
    vi.spyOn(activityClient, 'listActivityPeople').mockResolvedValue({ ok: true, data: [] });
  });

  it('muestra el estado del cierre, el autor, la hora y las correcciones', async () => {
    render(<ControlSheetsView onBack={vi.fn()} />);

    await waitFor(() => expect(screen.getByText('Enviado')).toBeInTheDocument());
    expect(screen.getByText('Envió:')).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByText('Anotó: Luis · 10:32')).toBeInTheDocument();
    expect(screen.getByText('Corregido 2 veces')).toBeInTheDocument();
    expect(screen.getByText('Ingresó: 2 kg')).toBeInTheDocument();
    expect(screen.getByText('Diferencia: 1 kg')).toBeInTheDocument();
  });

  it('pide el historial al tocar el producto y lo muestra con canal y etapa', async () => {
    vi.spyOn(controlSheetsClient, 'getEntries').mockResolvedValue({
      ok: true,
      data: [{
        quantity: '5.000',
        previous_quantity: '3.000',
        user: 'Luis',
        hora: '10:32',
        channel: 'app',
        stage: 'correction',
      }],
    });

    render(<ControlSheetsView onBack={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Tomate/ })).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Tomate/ }));

    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
    expect(controlSheetsClient.getEntries).toHaveBeenCalledWith(8, 1);
    expect(screen.getByText('Cantidad: 5 · Antes: 3')).toBeInTheDocument();
    expect(screen.getByText('Luis · 10:32 · App · corrección')).toBeInTheDocument();
  });

  it('separa lo que faltó anotar de lo que no se pidió', async () => {
    render(<ControlSheetsView onBack={vi.fn()} />);

    const heading = await screen.findByRole('heading', { name: 'Faltó anotar' });
    const faltantes = heading.closest('section');
    expect(within(faltantes).getByText('Cebolla')).toBeInTheDocument();
    expect(within(faltantes).queryByText('Perejil')).not.toBeInTheDocument();

    const summary = screen.getByText('No se pidieron (1)');
    const details = summary.closest('details');
    expect(details).not.toBeNull();
    expect(details.open).toBe(false);
    expect(within(details).getByText('Perejil')).toBeInTheDocument();
  });

  it('avisa cuando el área no tiene cierre diario activado y no lista faltantes', async () => {
    render(<ControlSheetsView onBack={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Proteínas en bodega' })).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: 'Proteínas en bodega' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esta área no tiene cierre diario activado: nadie la cuenta al cierre. Se activa en los ajustes del cierre.'
    );
    expect(screen.queryByRole('heading', { name: 'Faltó anotar' })).not.toBeInTheDocument();
  });

  it('muestra Sin detalle por línea y el autor del cierre antiguo', async () => {
    controlSheetsClient.getSheetDay.mockResolvedValue({
      ok: true,
      data: {
        date: '2026-11-20',
        sheets: [sheetReport({
          close: { count_id: 4, status: 'submitted', area_con_cierre: true, submitted_by: 'Ana', validated_by: null, sin_detalle_por_linea: true },
          sections: [{ name: 'Salsas', items: [item({ anotado_por: 'Ana', anotado_a: null, sin_detalle_por_linea: true })] }],
        })],
      },
    });

    render(<ControlSheetsView onBack={vi.fn()} />);

    await waitFor(() => expect(screen.getByText('Sin detalle por línea: lo envió Ana.')).toBeInTheDocument());
    expect(screen.getAllByText('Sin detalle por línea').length).toBeGreaterThan(0);
  });

  it('muestra el estado vacío cuando nadie anotó en la planilla', async () => {
    controlSheetsClient.getSheetDay.mockResolvedValue({
      ok: true,
      data: {
        date: '2026-11-24',
        sheets: [sheetReport({
          sections: [{ name: 'Salsas', items: [item({ anotado: null, estado: 'falto', anotado_por: null, anotado_a: null })] }],
          anotados_count: 0,
          sin_anotar_count: 1,
          sin_anotar: [{ item_id: 1, name: 'Tomate', section: 'Salsas' }],
        })],
      },
    });

    render(<ControlSheetsView onBack={vi.fn()} />);

    expect(await screen.findByText('Nadie anotó en esta planilla ese día.')).toBeInTheDocument();
  });

  it('muestra el error con reintento', async () => {
    controlSheetsClient.getSheetDay.mockResolvedValueOnce({ ok: false, status: 500, error: 'Error del servidor' });
    controlSheetsClient.getSheetDay.mockResolvedValueOnce({ ok: true, data: fullReport });

    render(<ControlSheetsView onBack={vi.fn()} />);

    expect(await screen.findByText('Error del servidor')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Reintentar/ }));

    await waitFor(() => expect(screen.getByText('Enviado')).toBeInTheDocument());
  });

  it('Por persona pagina con Cargar más', async () => {
    activityClient.listActivityPeople.mockResolvedValue({
      ok: true,
      data: [{ id: 10, nombre: 'Luis', cargo_label: 'Cocina' }],
    });
    const first = { quantity: '2.500', previous_quantity: null, item: 'Cebolla', unit: 'kg', planilla_nombre: 'Cocina', business_date: '2026-11-24', hora: '09:10', channel: 'chat', stage: 'draft' };
    const second = { quantity: '1.000', previous_quantity: '2.000', item: 'Tomate', unit: 'kg', planilla_nombre: 'Cocina', business_date: '2026-11-23', hora: '18:05', channel: 'app', stage: 'correction' };
    vi.spyOn(controlSheetsClient, 'getByPerson')
      .mockResolvedValueOnce({ ok: true, data: [first], meta: { current_page: 1, last_page: 2 } })
      .mockResolvedValueOnce({ ok: true, data: [second], meta: { current_page: 2, last_page: 2 } });

    render(<ControlSheetsView onBack={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Por persona' })).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: 'Por persona' }));
    await waitFor(() => expect(screen.getByLabelText('Persona')).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Persona'), { target: { value: '10' } });

    expect(await screen.findByText('Cebolla')).toBeInTheDocument();
    expect(controlSheetsClient.getByPerson).toHaveBeenCalledWith('10', expect.any(String), expect.any(String), 1);

    fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }));

    expect(await screen.findByText('Tomate')).toBeInTheDocument();
    expect(controlSheetsClient.getByPerson).toHaveBeenLastCalledWith('10', expect.any(String), expect.any(String), 2);
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument();
  });

  it('no muestra nada sin inventory.sheets.review', async () => {
    setStoredUser({ id: 2, capabilities: { role: 'kitchen_staff', abilities: ['inventory.count.kitchen'] } });

    render(<ControlSheetsView onBack={vi.fn()} />);

    expect(screen.getByText('Solo el dueño y la administración pueden ver lo que anotó el equipo.')).toBeInTheDocument();
    expect(controlSheetsClient.getSheetDay).not.toHaveBeenCalled();
  });
});
