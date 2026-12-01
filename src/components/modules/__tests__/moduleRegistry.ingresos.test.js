import { describe, it, expect } from 'vitest';
import { ABILITIES } from '../../../services/permissions';
import { MODULE_REGISTRY, getVisibleModules, getModuleBySubView } from '../moduleRegistry';

describe('moduleRegistry - Ingresos (Brief 63p)', () => {
  it('registra el modulo con cualquiera de los dos permisos', () => {
    const module = getModuleBySubView('ingresos');

    expect(module).toMatchObject({
      id: 'ingresos',
      label: 'Ingresos',
      description: 'Lo que llegó y su aprobación',
      permissions: [ABILITIES.INVENTORY_INGRESOS_REGISTER, ABILITIES.INVENTORY_INGRESOS_APPROVE],
    });
    expect(module.icon).toBeDefined();
    expect(module.roleRequiredLabel).toContain('jefes');
  });

  it('muestra la tarjeta con register o con approve y la oculta a un mesero sin ellos', () => {
    const withUser = (role, abilities) => ({ id: 1, capabilities: { role, abilities } });
    const head = withUser('kitchen_head', [ABILITIES.INVENTORY_INGRESOS_REGISTER]);
    const owner = withUser('owner', [ABILITIES.INVENTORY_INGRESOS_APPROVE]);
    const waiter = withUser('waiter', [ABILITIES.INVENTORY_VIEW, ABILITIES.SUPPLY_REQUEST]);

    expect(getVisibleModules(head).some((row) => row.id === 'ingresos')).toBe(true);
    expect(getVisibleModules(owner).some((row) => row.id === 'ingresos')).toBe(true);
    expect(getVisibleModules(waiter).some((row) => row.id === 'ingresos')).toBe(false);
    expect(MODULE_REGISTRY.filter((row) => row.id === 'ingresos')).toHaveLength(1);
  });
});
