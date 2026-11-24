import { describe, it, expect } from 'vitest';
import { ABILITIES } from '../../../services/permissions';
import { MODULE_REGISTRY, getVisibleModules } from '../moduleRegistry';

describe('moduleRegistry - Ajustes de RunFood (Brief 48p, vuelta 2)', () => {
  it('registra el modulo con el permiso de revisar planillas', () => {
    const module = MODULE_REGISTRY.find((row) => row.id === 'ajustes_runfood');

    expect(module).toMatchObject({
      label: 'Ajustes de RunFood',
      subView: 'ajustes_runfood',
      permissions: [ABILITIES.INVENTORY_SHEETS_REVIEW],
    });
    expect(module.roleRequiredLabel).toContain('due\u00f1o');
  });

  it('muestra la tarjeta a dueno y administracion y la oculta a cocina', () => {
    const owner = { id: 1, capabilities: { role: 'owner', abilities: [ABILITIES.INVENTORY_SHEETS_REVIEW] } };
    const admin = { id: 2, capabilities: { role: 'admin', abilities: [ABILITIES.INVENTORY_SHEETS_REVIEW] } };
    const kitchen = { id: 3, capabilities: { role: 'kitchen', abilities: [ABILITIES.INVENTORY_COUNT_KITCHEN] } };

    expect(getVisibleModules(owner).some((row) => row.id === 'ajustes_runfood')).toBe(true);
    expect(getVisibleModules(admin).some((row) => row.id === 'ajustes_runfood')).toBe(true);
    expect(getVisibleModules(kitchen).some((row) => row.id === 'ajustes_runfood')).toBe(false);
  });
});
