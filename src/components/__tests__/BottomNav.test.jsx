import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BottomNav, { buildTabs } from '../BottomNav';
import { ABILITIES } from '../../services/permissions';

describe('BottomNav (Brief 67p)', () => {
  it('buildTabs: con meat.kitchen.view hay 4 pestañas y Carnes es la segunda', () => {
    const user = { id: 1, capabilities: { abilities: [ABILITIES.MEAT_KITCHEN_VIEW] } };

    const tabs = buildTabs(user);

    expect(tabs).toHaveLength(4);
    expect(tabs.map((tab) => tab.id)).toEqual(['ualdo', 'carnes', 'mas', 'settings']);
    expect(tabs[1].label).toBe('Carnes');
  });

  it('buildTabs: sin el permiso hay 3 pestañas', () => {
    expect(buildTabs(null)).toHaveLength(3);
    expect(buildTabs({ id: 1, capabilities: { abilities: [ABILITIES.INVENTORY_VIEW] } }).map((tab) => tab.id))
      .toEqual(['ualdo', 'mas', 'settings']);
  });

  it('muestra Carnes solo para quien tiene el permiso y marca la pestaña activa', () => {
    const user = { id: 1, capabilities: { abilities: [ABILITIES.MEAT_KITCHEN_VIEW] } };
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
