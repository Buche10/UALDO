import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BottomNav, { buildTabs } from '../BottomNav';
import { ABILITIES, ROLES } from '../../services/permissions';

const tabIds = (user) => buildTabs(user).map((tab) => tab.id);

describe('BottomNav (Brief 67p / 73p)', () => {
  it('buildTabs: con meat.sheet.fill y admin hay 4 pestañas y Carnes es la segunda', () => {
    const user = { id: 1, capabilities: { role: ROLES.ADMIN, abilities: [ABILITIES.MEAT_SHEET_FILL] } };

    const tabs = buildTabs(user);

    expect(tabs).toHaveLength(4);
    expect(tabs.map((tab) => tab.id)).toEqual(['ualdo', 'carnes', 'mas', 'settings']);
    expect(tabs[1].label).toBe('Carnes');
  });

  it('buildTabs: sin el permiso de carnes, admin ve 3 pestañas y null ve 2', () => {
    expect(buildTabs(null).map((tab) => tab.id)).toEqual(['ualdo', 'settings']);
    expect(buildTabs({ id: 1, capabilities: { role: ROLES.ADMIN, abilities: [ABILITIES.INVENTORY_VIEW] } }).map((tab) => tab.id))
      .toEqual(['ualdo', 'mas', 'settings']);
  });

  it('muestra Carnes solo para quien tiene el permiso y marca la pestaña activa', () => {
    const user = { id: 1, capabilities: { role: ROLES.KITCHEN_HEAD, abilities: [ABILITIES.MEAT_SHEET_FILL] } };
    const setActiveTab = vi.fn();

    const { rerender } = render(<BottomNav activeTab="carnes" setActiveTab={setActiveTab} user={user} />);

    const active = screen.getByRole('button', { name: /Carnes/ });
    expect(active).toHaveAttribute('aria-current', 'page');
    fireEvent.click(active);
    expect(setActiveTab).toHaveBeenCalledWith('carnes');

    rerender(<BottomNav activeTab="ualdo" setActiveTab={setActiveTab} user={null} />);
    expect(screen.queryByRole('button', { name: /Carnes/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Más/ })).toBeNull();
  });
});

describe('BottomNav sin Más para jefes y con Caja (Brief 73p)', () => {
  const withAbilities = (role, abilities) => ({ id: 1, capabilities: { role, abilities } });

  it('jefe de salón ve Ualdo, Caja y Ajustes', () => {
    const user = withAbilities(ROLES.LOUNGE_HEAD, [ABILITIES.CASH_REGISTER]);
    expect(tabIds(user)).toEqual(['ualdo', 'caja', 'settings']);
    expect(buildTabs(user).map((tab) => tab.label)).toEqual(['Ualdo', 'Caja', 'Ajustes']);
  });

  it('jefe de cocina ve Ualdo, Carnes y Ajustes', () => {
    const user = withAbilities(ROLES.KITCHEN_HEAD, [ABILITIES.MEAT_SHEET_FILL]);
    expect(tabIds(user)).toEqual(['ualdo', 'carnes', 'settings']);
  });

  it('personal de salón con meat.inventory.view ve Ualdo, Carnes y Ajustes', () => {
    const user = withAbilities(ROLES.LOUNGE_STAFF, [ABILITIES.MEAT_INVENTORY_VIEW]);
    expect(tabIds(user)).toEqual(['ualdo', 'carnes', 'settings']);
  });

  it('kitchen_staff sin permiso de carnes, lounge_staff sin meat.inventory.view y staff ven solo Ualdo y Ajustes', () => {
    expect(tabIds(withAbilities(ROLES.KITCHEN_STAFF, [ABILITIES.INVENTORY_COUNT_KITCHEN]))).toEqual(['ualdo', 'settings']);
    expect(tabIds(withAbilities(ROLES.LOUNGE_STAFF, [ABILITIES.CASH_REGISTER, ABILITIES.ASSETS_COUNT_LOUNGE])))
      .toEqual(['ualdo', 'settings']);
    expect(tabIds(withAbilities(ROLES.STAFF, []))).toEqual(['ualdo', 'settings']);
  });

  it('dueña y admin ven Ualdo, Carnes, Más y Ajustes', () => {
    for (const role of [ROLES.ADMIN, ROLES.OWNER]) {
      expect(tabIds(withAbilities(role, [ABILITIES.MEAT_KITCHEN_EXPECTED]))).toEqual(['ualdo', 'carnes', 'mas', 'settings']);
      expect(tabIds(withAbilities(role, []))).toEqual(['ualdo', 'mas', 'settings']);
    }
  });

  it('un dueño con un cargo de base no pierde Más', () => {
    expect(tabIds({ id: 1, role: ROLES.STAFF, capabilities: { is_owner: true } })).toEqual(['ualdo', 'carnes', 'mas', 'settings']);
    expect(tabIds({ id: 1, role: ROLES.STAFF, capabilities: { is_owner: true, abilities: [] } })).toEqual(['ualdo', 'mas', 'settings']);
  });

  it('la barra de un jefe no muestra Más y sus botones navegan', () => {
    const setActiveTab = vi.fn();
    const user = withAbilities(ROLES.LOUNGE_HEAD, [ABILITIES.CASH_REGISTER]);

    render(<BottomNav activeTab="ualdo" setActiveTab={setActiveTab} user={user} />);

    const labels = screen.getAllByRole('button').map((button) => button.textContent);
    expect(labels).toEqual(['Ualdo', 'Caja', 'Ajustes']);
    fireEvent.click(screen.getByRole('button', { name: 'Caja' }));
    expect(setActiveTab).toHaveBeenCalledWith('caja');
  });
});
