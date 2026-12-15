import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import App from '../App';
import * as auth from '../services/auth';
import * as apiClient from '../services/apiClient';
import { canOpenMoreMenu, ABILITIES } from '../services/permissions';

// El estado activeTab no se puede forzar desde fuera: se controla la guarda de
// "Más" para simular que un usuario en Más deja de poder abrirla.
const permissionsActual = vi.hoisted(() => ({ canOpenMoreMenu: null }));

vi.mock('../services/permissions', async (importOriginal) => {
  const actual = await importOriginal();
  permissionsActual.canOpenMoreMenu = actual.canOpenMoreMenu;
  return { ...actual, canOpenMoreMenu: vi.fn(actual.canOpenMoreMenu) };
});

const kitchenStaff = {
  id: 31,
  name: 'Ana Cocina',
  role: 'kitchen_staff',
  capabilities: {
    role: 'kitchen_staff',
    abilities: [
      ABILITIES.INVENTORY_COUNT_KITCHEN,
      ABILITIES.CASH_REGISTER,
      ABILITIES.ASSETS_COUNT_KITCHEN,
      ABILITIES.MEAT_KITCHEN_VIEW,
      ABILITIES.MEAT_SHEET_FILL,
    ],
  },
};

const loungeStaff = {
  id: 32,
  name: 'Luis Salón',
  capabilities: { role: 'lounge_staff', abilities: [ABILITIES.INVENTORY_COUNT_LOUNGE, ABILITIES.CASH_REGISTER] },
};

const adminUser = {
  id: 33,
  name: 'Lore Admin',
  capabilities: {
    role: 'admin',
    abilities: [ABILITIES.INVENTORY_COUNT_LOUNGE, ABILITIES.CASH_REGISTER, ABILITIES.SUPPLY_DECIDE],
  },
};

const mockAuthenticated = (user) => {
  vi.spyOn(auth, 'isAuthenticated').mockReturnValue(true);
  vi.spyOn(auth, 'getUser').mockReturnValue(user);
  vi.spyOn(auth, 'fetchMe').mockResolvedValue(user);
};

const mockRequests = (notification) => vi.spyOn(apiClient, 'request').mockImplementation((path) => {
  if (path === '/notifications/unread-count') {
    return Promise.resolve({ ok: true, data: { count: notification ? 1 : 0 } });
  }
  if (path === '/notifications' || path.startsWith('/notifications?')) {
    return Promise.resolve({
      ok: true,
      data: {
        data: notification ? [notification] : [],
        meta: { current_page: 1, last_page: 1 },
      },
    });
  }
  return Promise.resolve({ ok: true, data: { data: [], meta: { current_page: 1, last_page: 1 } } });
});

const pedidosNotification = (id) => ({
  id,
  title: 'Pedido pendiente',
  body: 'Hay un pedido por revisar',
  category: 'pedidos',
  action: { screen: 'pedidos' },
  read_at: '2026-11-02T20:00:00Z',
  created_at: '2026-11-02T20:00:00Z',
});

const openNotification = async () => {
  await screen.findByLabelText('Mensaje para el asistente');
  fireEvent.click(screen.getByLabelText(/Avisos/i));
  fireEvent.click(await screen.findByText('Pedido pendiente'));
};

describe('App con personal de base (Brief 69p)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    canOpenMoreMenu.mockImplementation(permissionsActual.canOpenMoreMenu);
    localStorage.clear();
  });

  it('kitchen_staff ve solo Ualdo, Carnes y Ajustes, y no entra en Más', async () => {
    mockAuthenticated(kitchenStaff);
    mockRequests();

    render(<App />);

    await screen.findByLabelText('Mensaje para el asistente');
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
    const labels = within(nav).getAllByRole('button').map((button) => button.textContent);
    expect(labels).toEqual(['Ualdo', 'Carnes', 'Ajustes']);
    expect(screen.queryByRole('button', { name: 'Más' })).toBeNull();
  });

  it('lounge_staff ve solo Ualdo y Ajustes', async () => {
    mockAuthenticated(loungeStaff);
    mockRequests();

    render(<App />);

    await screen.findByLabelText('Mensaje para el asistente');
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
    const labels = within(nav).getAllByRole('button').map((button) => button.textContent);
    expect(labels).toEqual(['Ualdo', 'Ajustes']);
  });

  it('quien estaba en Más y pasa a ser personal de base vuelve a Ualdo y no ve Más', async () => {
    mockAuthenticated(adminUser);
    localStorage.setItem('ualdo_user', JSON.stringify(adminUser));
    mockRequests();

    render(<App />);
    await screen.findByLabelText('Mensaje para el asistente');
    fireEvent.click(screen.getByRole('button', { name: 'Más' }));
    expect(await screen.findByText('Más herramientas')).toBeInTheDocument();

    canOpenMoreMenu.mockReturnValue(false);
    fireEvent.click(screen.getByLabelText(/Avisos/i));

    await waitFor(() => {
      expect(screen.queryByText('Más herramientas')).toBeNull();
    });
    expect(screen.getByLabelText('Mensaje para el asistente')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ualdo' }).className).toContain('active');
  });

  it('un aviso de Más abre el chat para un empleado y no muestra la pantalla', async () => {
    mockAuthenticated(loungeStaff);
    mockRequests(pedidosNotification('33333333-3333-3333-3333-333333333333'));
    localStorage.setItem('ualdo_user', JSON.stringify(loungeStaff));

    render(<App />);
    await openNotification();

    expect(await screen.findByLabelText('Mensaje para el asistente')).toBeInTheDocument();
    expect(screen.queryByText('Pedidos internos')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ualdo' }).className).toContain('active');
    expect(screen.queryByRole('button', { name: 'Más' })).toBeNull();
  });

  it('sin el usuario guardado, la guarda de la navegación también devuelve el chat al empleado', async () => {
    mockAuthenticated(loungeStaff);
    mockRequests(pedidosNotification('44444444-4444-4444-4444-444444444444'));

    render(<App />);
    await openNotification();

    expect(await screen.findByLabelText('Mensaje para el asistente')).toBeInTheDocument();
    expect(screen.queryByText('Pedidos internos')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ualdo' }).className).toContain('active');
  });

  it('el mismo aviso abre su pantalla dentro de Más para administración', async () => {
    mockAuthenticated(adminUser);
    localStorage.setItem('ualdo_user', JSON.stringify(adminUser));
    mockRequests(pedidosNotification('55555555-5555-5555-5555-555555555555'));

    render(<App />);
    await openNotification();

    expect(await screen.findByText('Pedidos internos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Más' }).className).toContain('active');
  });
});
