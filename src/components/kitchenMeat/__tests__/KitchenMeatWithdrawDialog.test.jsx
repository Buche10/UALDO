import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import KitchenMeatWithdrawDialog, { WITHDRAW_DIALOG_Z_INDEX } from '../KitchenMeatWithdrawDialog';
import { createKitchenMeatWithdrawal } from '../../../services/kitchenMeatClient';

vi.mock('../../../services/kitchenMeatClient', async () => {
  const actual = await vi.importActual('../../../services/kitchenMeatClient');
  return { ...actual, createKitchenMeatWithdrawal: vi.fn() };
});

const cuts = [
  { inventory_item_id: 12, nombre: 'Lomo', unidad: 'unidad', en_bodega: { texto: '40.000', valor: 40 } },
  { inventory_item_id: 13, nombre: 'Picaña', unidad: 'unidad', en_bodega: { texto: '4.000', valor: 4 } },
];

/** Cortes de la planilla: el motor no le entrega saldo a la cocina (Brief 71p). */
const blindCuts = [
  { inventory_item_id: 12, nombre: 'Lomo', unidad: 'unidad' },
  { inventory_item_id: 13, nombre: 'Picaña', unidad: 'kg' },
];

const inputFor = (name) => document.getElementById(`withdraw-qty-${name}`);

describe('KitchenMeatWithdrawDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
  });

  it('se monta en document.body por encima de la barra inferior (Brief 70p_fix)', () => {
    const { container } = render(
      <KitchenMeatWithdrawDialog cuts={cuts} onClose={vi.fn()} onSuccess={vi.fn()} />
    );

    const dialog = screen.getByRole('dialog');
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.parentElement).toBe(document.body);
    expect(WITHDRAW_DIALOG_Z_INDEX).toBeGreaterThan(100);
    expect(Number(dialog.style.zIndex)).toBe(WITHDRAW_DIALOG_Z_INDEX);
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeInTheDocument();
  });

  it('tiene Registrar deshabilitado sin cantidades y lo habilita al escribir', () => {
    render(<KitchenMeatWithdrawDialog cuts={cuts} onClose={vi.fn()} onSuccess={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Registrar' })).toBeDisabled();
    fireEvent.change(inputFor(12), { target: { value: '2' } });
    expect(screen.getByRole('button', { name: 'Registrar' })).not.toBeDisabled();
  });

  it('bloquea 0, decimales y más que en bodega sin llamar al motor', async () => {
    const onSuccess = vi.fn();
    render(<KitchenMeatWithdrawDialog cuts={cuts} onClose={vi.fn()} onSuccess={onSuccess} />);

    fireEvent.change(inputFor(13), { target: { value: '0' } });
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeDisabled();

    fireEvent.change(inputFor(13), { target: { value: '1.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));
    expect(screen.getByText('La cantidad debe ser un número entero de 1 a 500.')).toBeTruthy();

    fireEvent.change(inputFor(13), { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));
    expect(screen.getByText('En bodega figuran 4 pedazos.')).toBeTruthy();

    expect(createKitchenMeatWithdrawal).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('a ciegas no muestra el saldo de bodega ni topa la cantidad por saldo', async () => {
    const onSuccess = vi.fn();
    createKitchenMeatWithdrawal.mockResolvedValue({ ok: true, status: 200, data: { data: { id: 4 } } });
    render(
      <KitchenMeatWithdrawDialog
        cuts={blindCuts}
        showStock={false}
        onClose={vi.fn()}
        onSuccess={onSuccess}
      />,
    );

    expect(screen.queryByText(/en bodega/i)).toBeNull();

    fireEvent.change(inputFor(13), { target: { value: '300' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));

    await waitFor(() => expect(createKitchenMeatWithdrawal).toHaveBeenCalledTimes(1));
    expect(createKitchenMeatWithdrawal.mock.calls[0][0].lines).toEqual([{ inventory_item_id: 13, quantity: 300 }]);
    expect(onSuccess).toHaveBeenCalledWith('Listo. Sacaste de bodega: 300 Picaña.');
  });

  it('a ciegas el 422 del motor dice cuánto hay en bodega', async () => {
    createKitchenMeatWithdrawal.mockResolvedValue({
      ok: false,
      status: 422,
      error: 'En bodega figuran 4 pedazos de Picaña.',
      data: { errors: { 'lines.0.inventory_item_id': ['En bodega figuran 4 pedazos de Picaña.'] } },
    });
    render(
      <KitchenMeatWithdrawDialog cuts={blindCuts} showStock={false} onClose={vi.fn()} onSuccess={vi.fn()} />,
    );

    fireEvent.change(inputFor(13), { target: { value: '300' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));

    const error = await screen.findByText('En bodega figuran 4 pedazos de Picaña.');
    expect(error.id).toBe('withdraw-qty-13-error');
  });

  it('envía solo las líneas con cantidad y recarga la tabla al terminar bien', async () => {
    const onSuccess = vi.fn();
    createKitchenMeatWithdrawal.mockResolvedValue({ ok: true, status: 200, data: { data: { id: 3 } } });
    render(<KitchenMeatWithdrawDialog cuts={cuts} onClose={vi.fn()} onSuccess={onSuccess} />);

    fireEvent.change(inputFor(12), { target: { value: '10' } });
    fireEvent.change(inputFor(13), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/Nota/), { target: { value: 'Para el servicio' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith('Listo. Sacaste de bodega: 10 Lomo, 3 Picaña.'));
    expect(createKitchenMeatWithdrawal).toHaveBeenCalledTimes(1);
    expect(createKitchenMeatWithdrawal.mock.calls[0][0]).toMatchObject({
      note: 'Para el servicio',
      lines: [{ inventory_item_id: 12, quantity: 10 }, { inventory_item_id: 13, quantity: 3 }],
    });
  });

  it('usa el mismo client_uuid en un reintento', async () => {
    createKitchenMeatWithdrawal
      .mockResolvedValueOnce({ ok: false, status: 0, isNetworkError: true, error: 'Error de conexión' })
      .mockResolvedValueOnce({ ok: true, status: 200, data: { data: { id: 3 } } });
    const onSuccess = vi.fn();
    render(<KitchenMeatWithdrawDialog cuts={cuts} onClose={vi.fn()} onSuccess={onSuccess} />);

    fireEvent.change(inputFor(12), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));
    await screen.findByText('Error de conexión');

    fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());

    const first = createKitchenMeatWithdrawal.mock.calls[0][0].clientUuid;
    const second = createKitchenMeatWithdrawal.mock.calls[1][0].clientUuid;
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(second).toBe(first);
  });

  it('muestra los mensajes 422 junto a su corte y conserva lo escrito', async () => {
    createKitchenMeatWithdrawal.mockResolvedValue({
      ok: false,
      status: 422,
      error: 'En bodega figuran 4 pedazos de Picaña.',
      data: { errors: { 'lines.1.inventory_item_id': ['En bodega figuran 4 pedazos de Picaña.'] } },
    });
    const onSuccess = vi.fn();
    render(<KitchenMeatWithdrawDialog cuts={cuts} onClose={vi.fn()} onSuccess={onSuccess} />);

    fireEvent.change(inputFor(12), { target: { value: '10' } });
    fireEvent.change(inputFor(13), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/Nota/), { target: { value: 'Nota larga' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));

    const error = await screen.findByText('En bodega figuran 4 pedazos de Picaña.');
    expect(error.id).toBe('withdraw-qty-13-error');
    expect(inputFor(12).value).toBe('10');
    expect(inputFor(13).value).toBe('3');
    expect(screen.getByLabelText(/Nota/).value).toBe('Nota larga');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('muestra los mensajes 409 del motor', async () => {
    createKitchenMeatWithdrawal.mockResolvedValue({ ok: false, status: 409, error: 'La cocina de carnes no está activa en este negocio.' });
    render(<KitchenMeatWithdrawDialog cuts={cuts} onClose={vi.fn()} onSuccess={vi.fn()} />);

    fireEvent.change(inputFor(12), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));

    expect(await screen.findByText('La cocina de carnes no está activa en este negocio.')).toBeTruthy();
  });

  it('sin conexión bloquea Registrar y lo dice', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    window.dispatchEvent(new Event('offline'));
    render(<KitchenMeatWithdrawDialog cuts={cuts} onClose={vi.fn()} onSuccess={vi.fn()} />);

    fireEvent.change(inputFor(12), { target: { value: '10' } });

    expect(screen.getByText('Necesitas conexión para registrar el retiro.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeDisabled();
  });
});
