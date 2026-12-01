import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BottomNav, { buildTabs } from '../BottomNav';
import { ABILITIES, ROLES } from '../../services/permissions';

const tabIds = (user) => buildTabs(user).map((tab) => tab.id);

describe('BottomNav (Brief 67p)', () => {
  it('buildTabs: con meat.kitchen.view hay 4 pestañas y Carnes es la segunda', () => {
    const user = { id: 1, capabilities: { role: ROLES.ADMIN, abilities: [ABILITIES.MEAT_KITCHEN_VIEW] } };

    const tabs = buildTabs(user);

    expect(tabs).toHaveLength(4);
    expect(tabs.map((tab) => tab.id)).toEqual(['ualdo', 'carnes', 'mas', 'settings']);
    expect(tabs[1].label).toBe('Carnes');
  });

  it('buildTabs: sin el permiso hay 3 pestañas', () => {
    expect(buildTabs(null)).toHaveLength(3);
    expect(buildTabs({ id: 1, capabilities: { role: ROLES.ADMIN, abilities: [ABILITIES.INVENTORY_VIEW] } }).map((tab) => tab.id))
      .toEqual(['ualdo', 'mas', 'settings']);
  });

  it('muestra Carnes solo para quien tiene el permiso y marca la pestaña activa', () => {
    const user = { id: 1, capabilities: { role: ROLES.KITCHEN_HEAD, abilities: [ABILITIES.MEAT_KITCHEN_VIEW] } };
    const setActiveTab = vi.fn();

    const { rerender } = render(<BottomNav activeTab="carnes" setActiveTab={setActiveTab} user={user} />);

    const active = screen.getByRole('button', { name: /Carnes/ });
    expect(active).toHaveAttribute('aria-current', 'page');
    fireEvent.click(active);
    expect(setActiveTab).toHaveBeenCalledWith('carnes');

    rerender(<BottomNav activeTab="ualdo" setActiveTab={setActiveTab} user={null} />);
    expect(screen.queryByRole('button', { name: /Carnes/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Más/ })).toBeTruthy();
  });
});

describe('BottomNav con personal de base (Brief 69p)', () => {
  const withAbilities = (role, abilities) => ({ id: 1, capabilities: { role, abilities } });

  it('kitchen_staff con meat.kitchen.view ve Ualdo, Carnes y Ajustes, sin Más', () => {
    const user = withAbilities(ROLES.KITCHEN_STAFF, [ABILITIES.MEAT_KITCHEN_VIEW, ABILITIES.INVENTORY_COUNT_KITCHEN]);

    const tabs = buildTabs(user);

    expect(tabs.map((tab) => tab.id)).toEqual(['ualdo', 'carnes', 'settings']);
    expect(tabs.map((tab) => tab.label)).toEqual(['Ualdo', 'Carnes', 'Ajustes']);
  });

  it('kitchen_staff sin meat.kitchen.view, lounge_staff y staff ven solo Ualdo y Ajustes', () => {
    expect(tabIds(withAbilities(ROLES.KITCHEN_STAFF, [ABILITIES.INVENTORY_COUNT_KITCHEN]))).toEqual(['ualdo', 'settings']);
    expect(tabIds(withAbilities(ROLES.LOUNGE_STAFF, [ABILITIES.CASH_REGISTER, ABILITIES.ASSETS_COUNT_LOUNGE])))
      .toEqual(['ualdo', 'settings']);
    expect(tabIds(withAbilities(ROLES.STAFF, []))).toEqual(['ualdo', 'settings']);
  });

  it('lee el cargo también en user.role', () => {
    expect(tabIds({ id: 1, role: ROLES.LOUNGE_STAFF })).toEqual(['ualdo', 'settings']);
  });

  it('kitchen_head, lounge_head, admin y dueño siguen viendo Más como hoy', () => {
    for (const role of [ROLES.KITCHEN_HEAD, ROLES.LOUNGE_HEAD, ROLES.ADMIN, ROLES.OWNER]) {
      expect(tabIds(withAbilities(role, [ABILITIES.MEAT_KITCHEN_VIEW]))).toEqual(['ualdo', 'carnes', 'mas', 'settings']);
      expect(tabIds(withAbilities(role, []))).toEqual(['ualdo', 'mas', 'settings']);
    }
  });

  it('un dueño con un cargo de base no pierde Más', () => {
    // Sin lista de permisos el dueño entra por el respaldo antiguo: puede todo, incluso Carnes.
    expect(tabIds({ id: 1, role: ROLES.STAFF, capabilities: { is_owner: true } })).toEqual(['ualdo', 'carnes', 'mas', 'settings']);
    expect(tabIds({ id: 1, role: ROLES.STAFF, capabilities: { is_owner: true, abilities: [] } })).toEqual(['ualdo', 'mas', 'settings']);
  });

  it('la barra de un empleado no muestra Más y sus botones navegan', () => {
    const setActiveTab = vi.fn();
    const user = withAbilities(ROLES.KITCHEN_STAFF, [ABILITIES.MEAT_KITCHEN_VIEW]);

    render(<BottomNav activeTab="ualdo" setActiveTab={setActiveTab} user={user} />);

    const labels = screen.getAllByRole('button').map((button) => button.textContent);
    expect(labels).toEqual(['Ualdo', 'Carnes', 'Ajustes']);
    fireEvent.click(screen.getByRole('button', { name: 'Ajustes' }));
    expect(setActiveTab).toHaveBeenCalledWith('settings');
  });
});
