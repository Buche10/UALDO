import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import KitchenMeatSheet from '../KitchenMeatSheet';
import { normalizeKitchenMeatSheet } from '../../../../services/kitchenMeatSheetClient';
import { finishKitchenMeatSheet, saveKitchenMeatCount } from '../../../../services/kitchenMeatSheetClient';
import { createKitchenMeatWithdrawal } from '../../../../services/kitchenMeatClient';
import { ABILITIES } from '../../../../services/permissions';
import { todayDateString, daysAgoDateString } from '../../../../services/dateStrings';

vi.mock('../../../../services/kitchenMeatClient', async () => {
  const actual = await vi.importActual('../../../../services/kitchenMeatClient');
  return { ...actual, createKitchenMeatWithdrawal: vi.fn() };
});

vi.mock('../../../../services/kitchenMeatSheetClient', async () => {
  const actual = await vi.importActual('../../../../services/kitchenMeatSheetClient');
  return {
    ...actual,
    fetchKitchenMeatSheet: vi.fn(),
    saveKitchenMeatCount: vi.fn(),
    finishKitchenMeatSheet: vi.fn(),
    createKitchenMeatArrival: vi.fn(),
    voidKitchenMeatArrival: vi.fn(),
  };
});

expect.extend({
  toHaveBeenCalledBefore(spy, other) {
    const pass = spy.mock.calls.length > 0
      && other.mock.calls.length > 0
      && spy.mock.invocationCallOrder[0] < other.mock.invocationCallOrder[0];
    return {
      pass,
      message: () => 'se esperaba que la primera función se llamara antes que la segunda',
    };
  },
});

const today = todayDateString();
const yesterday = daysAgoDateString(1);

const rawSheet = {
  fecha: today,
  cocina: { estado: 'abierta', terminada_por: null, terminada_a_las: null },
  bodega: { estado: 'terminada', terminada_por: 'Ana', terminada_a_las: '23:40' },
  cortes: [
    {
      inventory_item_id: 12,
      grupo: 'RES',
      orden: 1,
      nombre: 'Lomo',
      unidad: 'unidad',
      ayer: { cocina: '26', bodega: '107' },
      llegadas: [
        { id: 31, portions: '190', weight_kg: '56', waste_kg: '1.2', gramos_por_porcion: 295, note: null, registrado_por: 'Ana', hora: '07:12', anulada: false },
        { id: 32, portions: '10', weight_kg: null, waste_kg: null, gramos_por_porcion: null, note: null, registrado_por: 'Beto', hora: '09:30', anulada: true },
      ],
      paso_a_cocina: '12',
      existencia: { cocina: '20', bodega: null },
    },
    {
      inventory_item_id: 15,
      grupo: 'CERDO',
      orden: 1,
      nombre: 'Picaña',
      unidad: 'kg',
      ayer: { cocina: null, bodega: null },
      llegadas: [],
      paso_a_cocina: null,
      existencia: { cocina: null, bodega: '4' },
    },
  ],
};

const cook = { id: 7, capabilities: { abilities: [ABILITIES.MEAT_SHEET_FILL, ABILITIES.MEAT_KITCHEN_WITHDRAW] } };
const owner = {
  id: 1,
  capabilities: {
    abilities: [ABILITIES.MEAT_SHEET_FILL, ABILITIES.MEAT_KITCHEN_EXPECTED, ABILITIES.MEAT_KITCHEN_WITHDRAW, ABILITIES.MEAT_KITCHEN_VIEW],
  },
};

const renderSheet = (overrides = {}) => {
  const model = {
    today,
    date: today,
    setDate: vi.fn(),
    data: normalizeKitchenMeatSheet(rawSheet),
    loading: false,
    error: null,
    reload: vi.fn().mockResolvedValue({ ok: true }),
    applySheet: vi.fn(),
    ...overrides,
  };
  const onNotice = vi.fn();
  render(<KitchenMeatSheet model={model} user={cook} onNotice={onNotice} />);
  return { model, onNotice };
};

const card = (name) => screen.getByRole('article', { name: `Corte ${name}` });

describe('KitchenMeatSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    saveKitchenMeatCount.mockResolvedValue({ ok: true, status: 200, data: normalizeKitchenMeatSheet(rawSheet) });
    finishKitchenMeatSheet.mockResolvedValue({ ok: true, status: 202, estado: 'terminada', mensaje: 'Listo. Ualdo envía la planilla sola cuando lleguen las ventas de RunFood.', faltantes: [] });
  });

  it('muestra ayer quedó, las llegadas de hoy y lo que pasó a cocina', () => {
    renderSheet();

    const lomo = card('Lomo');
    expect(lomo).toHaveTextContent('Ayer quedó: cocina 26 · bodega 107');
    expect(lomo).toHaveTextContent('07:12 · 190 porciones · 56 kg · merma 1.2 kg · 295 g por porción · Ana');
    expect(lomo).toHaveTextContent('09:30 · 10 porciones · Beto · Anulada');
    expect(lomo).toHaveTextContent('Pasó a cocina hoy: 12');
    expect(card('Picaña')).toHaveTextContent('Ayer quedó: cocina - · bodega -');
    expect(within(card('Picaña')).getByText('Todavía no anotaste llegadas.')).toBeTruthy();
  });

  it('escribe los estados de cocina y bodega, con quien terminó', () => {
    renderSheet();

    expect(screen.getByText('Cocina: abierta')).toBeTruthy();
    expect(screen.getByText('Bodega: terminada por Ana a las 23:40, esperando las ventas de RunFood')).toBeTruthy();
  });

  it('no muestra ninguna cifra calculada por Ualdo', () => {
    renderSheet();

    expect(screen.queryByText(/en bodega/i)).toBeNull();
    expect(screen.queryByText(/\bahora\b/i)).toBeNull();
    expect(screen.queryByText(/comanda/i)).toBeNull();
    expect(screen.queryByText(/esperado/i)).toBeNull();
    expect(screen.queryByText(/diferencia/i)).toBeNull();
  });

  it('agrupa por grupo y cambia entre hoy y ayer', () => {
    const { model } = renderSheet();

    expect(screen.getByText('RES')).toBeTruthy();
    expect(screen.getByText('CERDO')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Ayer/ }));
    expect(model.setDate).toHaveBeenCalledWith(yesterday);

    fireEvent.click(screen.getByRole('button', { name: /^Hoy/ }));
    expect(model.setDate).toHaveBeenLastCalledWith(today);
  });

  it('mantiene la fecha si el usuario descarta el cambio con cambios sin guardar', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { model } = renderSheet();

    fireEvent.change(within(card('Lomo')).getByLabelText('Cocina'), { target: { value: '18' } });
    expect(screen.getByText(/Cambios sin guardar en cocina/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Ayer/ }));
    expect(confirmSpy).toHaveBeenCalled();
    expect(model.setDate).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it('solo envía los cortes cambiados y avisa que guardó', async () => {
    const { onNotice } = renderSheet();

    fireEvent.change(within(card('Lomo')).getByLabelText('Cocina'), { target: { value: '18' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar existencia de cocina' }));

    await waitFor(() => expect(saveKitchenMeatCount).toHaveBeenCalledTimes(1));
    expect(saveKitchenMeatCount).toHaveBeenCalledWith({
      date: today,
      location: 'kitchen',
      lines: [{ inventory_item_id: 12, counted_quantity: '18' }],
    });
    expect(onNotice).toHaveBeenCalledWith('Existencia guardada.');
  });

  it('no guarda cuando la cantidad escrita no sirve', () => {
    renderSheet();

    fireEvent.change(within(card('Lomo')).getByLabelText('Bodega'), { target: { value: '2,5' } });
    expect(screen.getByText(/Anota un número entero/)).toBeTruthy();
    expect(saveKitchenMeatCount).not.toHaveBeenCalled();
  });

  it('terminar guarda primero, termina después y muestra el mensaje del motor', async () => {
    const { model, onNotice } = renderSheet();

    fireEvent.change(within(card('Lomo')).getByLabelText('Cocina'), { target: { value: '18' } });
    fireEvent.click(screen.getByRole('button', { name: 'Terminar planilla de cocina' }));

    await waitFor(() => expect(finishKitchenMeatSheet).toHaveBeenCalledWith({ date: today, location: 'kitchen' }));
    expect(saveKitchenMeatCount).toHaveBeenCalledBefore(finishKitchenMeatSheet);
    expect(onNotice).toHaveBeenCalledWith('Listo. Ualdo envía la planilla sola cuando lleguen las ventas de RunFood.');
    expect(model.reload).toHaveBeenCalledWith(today);
  });

  it('resalta las tarjetas de los cortes que nombra el 422', async () => {
    finishKitchenMeatSheet.mockResolvedValueOnce({
      ok: false,
      status: 422,
      mensaje: 'Falta anotar: Lomo.',
      faltantes: ['Lomo'],
      error: 'Falta anotar: Lomo.',
    });
    renderSheet();

    fireEvent.click(screen.getByRole('button', { name: 'Terminar planilla de bodega' }));

    expect(await screen.findByText('Falta anotar este corte.')).toBeTruthy();
    expect(screen.getByText('Falta anotar: Lomo.')).toBeTruthy();
    expect(card('Lomo')).toHaveTextContent('Falta anotar este corte.');
    expect(card('Picaña')).not.toHaveTextContent('Falta anotar este corte.');
  });

  it('muestra el error del motor al guardar y deja la planilla', async () => {
    saveKitchenMeatCount.mockResolvedValueOnce({ ok: false, status: 409, error: 'El cierre de ese día ya se validó. Pide a la dueña que lo corrija.' });
    renderSheet();

    fireEvent.change(within(card('Lomo')).getByLabelText('Cocina'), { target: { value: '18' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar existencia de cocina' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('El cierre de ese día ya se validó. Pide a la dueña que lo corrija.');
  });

  it('abre el diálogo de llegada y el de sacar de bodega', () => {
    renderSheet();

    fireEvent.click(screen.getByRole('button', { name: /Llegó carne/ }));
    expect(screen.getByRole('dialog', { name: 'Llegó carne' })).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Cerrar'));
    fireEvent.click(screen.getByRole('button', { name: /Sacar de bodega/ }));
    expect(screen.getByRole('dialog', { name: 'Sacar de bodega' })).toBeTruthy();
  });

  it('saca de bodega sin ver el saldo, con su aviso y recargando la planilla', async () => {
    createKitchenMeatWithdrawal.mockResolvedValue({ ok: true, status: 200, data: { data: { id: 5 } } });
    const { model, onNotice } = renderSheet();

    fireEvent.click(screen.getByRole('button', { name: /Sacar de bodega/ }));
    const dialog = screen.getByRole('dialog', { name: 'Sacar de bodega' });
    expect(within(dialog).queryByText(/en bodega/i)).toBeNull();

    fireEvent.change(document.getElementById('withdraw-qty-12'), { target: { value: '300' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar' }));

    await waitFor(() => expect(createKitchenMeatWithdrawal).toHaveBeenCalledTimes(1));
    expect(createKitchenMeatWithdrawal.mock.calls[0][0].lines).toEqual([{ inventory_item_id: 12, quantity: 300 }]);
    expect(onNotice).toHaveBeenCalledWith('Listo. Sacaste de bodega: 300 Lomo.');
    expect(model.reload).toHaveBeenCalledWith(today);
    expect(screen.queryByRole('dialog', { name: 'Sacar de bodega' })).toBeNull();
  });

  it('anular solo aparece con meat.kitchen.expected', () => {
    const model = {
      today,
      date: today,
      setDate: vi.fn(),
      data: normalizeKitchenMeatSheet(rawSheet),
      loading: false,
      error: null,
      reload: vi.fn(),
      applySheet: vi.fn(),
    };

    const { unmount } = render(<KitchenMeatSheet model={model} user={cook} onNotice={vi.fn()} />);
    expect(within(card('Lomo')).queryByRole('button', { name: /Anular llegada/ })).toBeNull();
    unmount();

    render(<KitchenMeatSheet model={model} user={owner} onNotice={vi.fn()} />);
    expect(within(card('Lomo')).getByRole('button', { name: /Anular llegada/ })).toBeTruthy();
  });

  describe('guardar y terminar nunca traban la planilla (Brief 71p_fix)', () => {
    const kitchenField = (id) => document.getElementById(`sheet-count-kitchen-${id}`);
    const saveKitchen = () => screen.getByRole('button', { name: 'Guardar existencia de cocina' });
    const finishKitchen = () => screen.getByRole('button', { name: 'Terminar planilla de cocina' });

    it('borrar una existencia guardada no la envía y los botones siguen habilitados', async () => {
      const { onNotice } = renderSheet();
      fireEvent.change(kitchenField(12), { target: { value: '' } });
      fireEvent.click(saveKitchen());

      await waitFor(() => expect(onNotice).toHaveBeenCalledWith('Existencia guardada.'));
      expect(saveKitchenMeatCount).not.toHaveBeenCalled();
      expect(saveKitchen().disabled).toBe(false);
      expect(finishKitchen().disabled).toBe(false);
    });

    it('con un valor mal escrito no llama al motor y marca el campo', async () => {
      renderSheet();
      fireEvent.change(kitchenField(12), { target: { value: 'abc' } });
      fireEvent.click(saveKitchen());

      expect(await screen.findByText('Revisa los cortes marcados antes de guardar.')).toBeTruthy();
      expect(within(card('Lomo')).getByText('Anota un número entero.')).toBeTruthy();
      expect(saveKitchenMeatCount).not.toHaveBeenCalled();
      expect(finishKitchenMeatSheet).not.toHaveBeenCalled();
      expect(saveKitchen().disabled).toBe(false);
    });

    it('un error lanzado al terminar se muestra y los botones se recuperan', async () => {
      finishKitchenMeatSheet.mockRejectedValueOnce(new Error('La fecha debe tener el formato AAAA-MM-DD.'));
      renderSheet();
      fireEvent.click(finishKitchen());

      expect(await screen.findByText('La fecha debe tener el formato AAAA-MM-DD.')).toBeTruthy();
      expect(finishKitchen().disabled).toBe(false);
      expect(saveKitchen().disabled).toBe(false);
    });

    it('muestra Guardando... solo en el botón que se está enviando', async () => {
      let resolve;
      saveKitchenMeatCount.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
      renderSheet();
      fireEvent.change(kitchenField(12), { target: { value: '18' } });
      fireEvent.click(saveKitchen());

      expect(await screen.findByRole('button', { name: 'Guardando...' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Terminar planilla de cocina' }).disabled).toBe(true);
      expect(screen.queryByRole('button', { name: 'Enviando...' })).toBeNull();
      resolve({ ok: true, status: 200, data: normalizeKitchenMeatSheet(rawSheet) });
      await waitFor(() => expect(saveKitchen().disabled).toBe(false));
    });

    it('los botones de guardar y terminar quedan después del último corte', () => {
      renderSheet();
      const lastCut = card('Picaña');
      const follows = lastCut.compareDocumentPosition(saveKitchen()) & Node.DOCUMENT_POSITION_FOLLOWING;
      expect(follows).toBeTruthy();
    });
  });

  it('avisa cuando la planilla no carga', () => {
    renderSheet({ error: 'No se pudo cargar la planilla de carnes.', data: null });

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cargar la planilla de carnes.');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });
});
