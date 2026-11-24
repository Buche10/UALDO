import { describe, it, expect } from 'vitest';
import { ABILITIES } from '../../../services/permissions';
import { getVisibleModules, getModuleBySubView } from '../moduleRegistry';

describe('moduleRegistry - Planillas (Brief 48p, vuelta 1)', () => {
  it('muestra la tarjeta con inventory.sheets.review para dueño y administración', () => {
    const owner = { id: 1, capabilities: { role: 'owner', abilities: [ABILITIES.INVENTORY_SHEETS_REVIEW] } };
    const admin = { id: 2, capabilities: { role: 'admin', abilities: [ABILITIES.INVENTORY_SHEETS_REVIEW] } };

    expect(getVisibleModules(owner).some((module) => module.id === 'planillas')).toBe(true);
    expect(getVisibleModules(admin).some((module) => module.id === 'planillas')).toBe(true);
  });

  it('oculta la tarjeta a cocina y salón, aunque cuenten o sean jefes', () => {
    const abilities = [
      ABILITIES.INVENTORY_COUNT_KITCHEN,
      ABILITIES.INVENTORY_COUNT_LOUNGE,
      ABILITIES.INVENTORY_VALIDATE_KITCHEN,
      ABILITIES.INVENTORY_VALIDATE_LOUNGE,
    ];

    for (const role of ['kitchen_staff', 'lounge_staff', 'kitchen_head', 'lounge_head']) {
      const user = { id: 3, capabilities: { role, abilities } };
      expect(getVisibleModules(user).some((module) => module.id === 'planillas')).toBe(false);
    }
  });

  it('declara la subvista, el permiso y la etiqueta de cargo del brief', () => {
    const module = getModuleBySubView('planillas');

    expect(module).toMatchObject({
      id: 'planillas',
      label: 'Planillas',
      description: 'Lo que anotó el equipo en cada planilla',
      permissions: [ABILITIES.INVENTORY_SHEETS_REVIEW],
      subView: 'planillas',
      roleRequiredLabel: 'dueño o administración',
    });
    expect(module.icon).toBeTruthy();
  });
});
