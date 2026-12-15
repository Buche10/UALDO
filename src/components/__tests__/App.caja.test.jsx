import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../../App';
import { ABILITIES, ROLES } from '../../services/permissions';
import * as auth from '../../services/auth';

vi.mock('../../services/auth', () => ({
  isAuthenticated: vi.fn(),
  fetchMe: vi.fn(),
  getUser: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('../../hooks/useUnreadCount', () => ({
  useUnreadCount: () => ({ unreadCount: 0, refreshUnreadCount: vi.fn() }),
}));

vi.mock('../assistant/AssistantChat', () => ({
  default: () => <div>Chat de Ualdo</div>,
}));

vi.mock('../cashclose/declaration/CashDeclarationView', () => ({
  default: () => <div>Mi cierre de caja</div>,
}));

vi.mock('../LoginView', () => ({
  default: () => <div>Iniciar sesión</div>,
}));

describe('App pestaña Caja (Brief 73p)', () => {
  const loungeHead = {
    id: 5,
    name: 'Jefe Salón',
    capabilities: { role: ROLES.LOUNGE_HEAD, abilities: [ABILITIES.CASH_REGISTER] },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    auth.isAuthenticated.mockReturnValue(true);
    auth.getUser.mockReturnValue(loungeHead);
    auth.fetchMe.mockResolvedValue(loungeHead);
  });

  it('la pestaña Caja muestra "Mi cierre de caja" y al perder el permiso vuelve a Ualdo', async () => {
    render(<App />);

    const cajaBtn = await screen.findByRole('button', { name: 'Caja' });
    fireEvent.click(cajaBtn);

    expect(await screen.findByText('Mi cierre de caja')).toBeTruthy();

    window.dispatchEvent(new CustomEvent('ualdo:unauthorized'));

    expect(await screen.findByText('Iniciar sesión')).toBeTruthy();
    expect(screen.queryByText('Mi cierre de caja')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ualdo' })).toHaveAttribute('aria-current', 'page');
  });
});
