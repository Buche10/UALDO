import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import SuggestionChips from '../SuggestionChips';
import { ABILITIES, ROLES } from '../../../services/permissions';
import * as inventoryClient from '../../../services/inventoryClient';

const emptyInventory = { ok: true, data: { items: [], meta: { current_page: 1, last_page: 1 } } };

const employee = (role, abilities) => ({ id: 4, capabilities: { role, abilities } });

const renderChips = (user, onSelectChip = vi.fn()) => render(
  <SuggestionChips user={user} onSelectChip={onSelectChip} hasOpenWithdrawals={false} />
);

const toolbarChips = () => within(screen.getByRole('toolbar', { name: /sugerencias rápidas/i })).getAllByRole('button');

describe('SuggestionChips con personal de base (Brief 69p)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(inventoryClient, 'listInventory').mockResolvedValue(emptyInventory);
  });

  it('lounge_staff ve contar el cierre del día, declarar mi caja y contar la vajilla, y envía el prompt de cada una', async () => {
    const onSelect = vi.fn();
    renderChips(employee(ROLES.LOUNGE_STAFF, [
      ABILITIES.INVENTORY_COUNT_LOUNGE,
      ABILITIES.CASH_REGISTER,
      ABILITIES.ASSETS_COUNT_LOUNGE,
    ]), onSelect);

    expect(await screen.findByRole('button', { name: 'Contar el cierre del día' })).toBeInTheDocument();
    const caja = screen.getByRole('button', { name: 'Declarar mi caja' });
    const vajilla = screen.getByRole('button', { name: 'Contar la vajilla' });

    fireEvent.click(screen.getByRole('button', { name: 'Contar el cierre del día' }));
    fireEvent.click(caja);
    fireEvent.click(vajilla);

    expect(onSelect).toHaveBeenNthCalledWith(1, 'Quiero contar el cierre del día');
    expect(onSelect).toHaveBeenNthCalledWith(2, 'Quiero declarar el cierre de caja de hoy');
    expect(onSelect).toHaveBeenNthCalledWith(3, 'Quiero contar la vajilla');
    expect(screen.queryByRole('button', { name: 'Hacer el cierre de caja' })).toBeNull();
  });

  it('kitchen_staff ve las carnes de cocina y conserva su acceso a la bodega', async () => {
    const onSelect = vi.fn();
    renderChips(employee(ROLES.KITCHEN_STAFF, [
      ABILITIES.MEAT_KITCHEN_VIEW,
      ABILITIES.INVENTORY_VIEW,
      ABILITIES.WITHDRAWALS_DECLARE,
    ]), onSelect);

    const chip = await screen.findByRole('button', { name: 'Ver las carnes de cocina' });
    expect(screen.getByRole('button', { name: 'Voy a la bodega' })).toBeInTheDocument();

    fireEvent.click(chip);
    expect(onSelect).toHaveBeenCalledWith('¿Cuánta carne hay en cocina?');
  });

  it('cada tarea sale solo con su permiso', () => {
    renderChips(employee(ROLES.STAFF, [ABILITIES.ASSETS_COUNT_LOUNGE]));

    expect(screen.getByRole('button', { name: 'Contar la vajilla' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Contar el cierre del día' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Declarar mi caja' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ver las carnes de cocina' })).toBeNull();
  });

  it('lee el cargo en user.role y acepta el permiso de cocina o de salón para el cierre', () => {
    renderChips({ id: 3, role: ROLES.STAFF, capabilities: { abilities: [ABILITIES.INVENTORY_COUNT_KITCHEN] } });

    expect(screen.getByRole('button', { name: 'Contar el cierre del día' })).toBeInTheDocument();
  });

  it('quien revisa la caja no ve "Declarar mi caja"', () => {
    renderChips(employee(ROLES.LOUNGE_STAFF, [ABILITIES.CASH_REGISTER, ABILITIES.CASH_REVIEW]));

    expect(screen.queryByRole('button', { name: 'Declarar mi caja' })).toBeNull();
  });

  it('un empleado sin ninguno de esos permisos sigue viendo solo lo de su área', () => {
    renderChips(employee(ROLES.LOUNGE_STAFF, []));

    expect(screen.getByRole('button', { name: 'Reservas de hoy' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Contar el cierre del día' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Contar la vajilla' })).toBeNull();
  });

  it('un jefe con los mismos permisos no gana las tareas del empleado ni pierde las suyas', () => {
    renderChips(employee(ROLES.LOUNGE_HEAD, [
      ABILITIES.INVENTORY_COUNT_LOUNGE,
      ABILITIES.CASH_REGISTER,
      ABILITIES.ASSETS_COUNT_LOUNGE,
      ABILITIES.MEAT_KITCHEN_VIEW,
    ]));

    expect(screen.getByRole('button', { name: 'Hacer el cierre de caja' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reservas de hoy' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Contar el cierre del día' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Declarar mi caja' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Contar la vajilla' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ver las carnes de cocina' })).toBeNull();
  });

  it('un dueño con un cargo de base no recibe las tareas del empleado', () => {
    renderChips({ id: 1, role: ROLES.STAFF, capabilities: { is_owner: true, abilities: [ABILITIES.INVENTORY_COUNT_LOUNGE] } });

    expect(screen.queryByRole('button', { name: 'Contar el cierre del día' })).toBeNull();
  });

  it('las tareas del empleado van primero y nunca se muestran más de seis sugerencias', () => {
    renderChips(employee(ROLES.KITCHEN_STAFF, [
      ABILITIES.INVENTORY_COUNT_KITCHEN,
      ABILITIES.CASH_REGISTER,
      ABILITIES.ASSETS_COUNT_KITCHEN,
      ABILITIES.MEAT_KITCHEN_VIEW,
      ABILITIES.WITHDRAWALS_DECLARE,
      ABILITIES.OVERTIME_REGISTER_KITCHEN,
      ABILITIES.INVENTORY_VIEW,
    ]));

    const labels = toolbarChips().map((chip) => chip.textContent);
    expect(labels).toHaveLength(6);
    expect(labels.slice(0, 4)).toEqual([
      'Contar el cierre del día',
      'Declarar mi caja',
      'Contar la vajilla',
      'Ver las carnes de cocina',
    ]);
  });
});

describe('SuggestionChips con ingresos (Brief 63p)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(inventoryClient, 'listInventory').mockResolvedValue(emptyInventory);
  });

  it('kitchen_staff con register ve anotar lo que llegó y mis ingresos, y conserva sus tareas del 69p', async () => {
    const onSelect = vi.fn();
    renderChips(employee(ROLES.KITCHEN_STAFF, [
      ABILITIES.INVENTORY_INGRESOS_REGISTER,
      ABILITIES.INVENTORY_COUNT_KITCHEN,
      ABILITIES.ASSETS_COUNT_KITCHEN,
    ]), onSelect);

    const anotar = await screen.findByRole('button', { name: 'Anotar lo que llegó' });
    expect(screen.getByRole('button', { name: 'Mis ingresos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Contar el cierre del día' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Contar la vajilla' })).toBeInTheDocument();

    fireEvent.click(anotar);
    fireEvent.click(screen.getByRole('button', { name: 'Mis ingresos' }));
    expect(onSelect).toHaveBeenNthCalledWith(1, 'Quiero anotar lo que llegó hoy');
    expect(onSelect).toHaveBeenNthCalledWith(2, '¿Cómo van mis ingresos?');
  });

  it('sin register no ve las sugerencias de ingresos', () => {
    renderChips(employee(ROLES.LOUNGE_STAFF, [ABILITIES.INVENTORY_COUNT_LOUNGE]));

    expect(screen.queryByRole('button', { name: 'Anotar lo que llegó' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mis ingresos' })).toBeNull();
  });

  it('con más de seis sugerencias, las tareas del 69p y anotar lo que llegó van antes que reportar un problema', () => {
    renderChips(employee(ROLES.KITCHEN_STAFF, [
      ABILITIES.INVENTORY_INGRESOS_REGISTER,
      ABILITIES.INVENTORY_COUNT_KITCHEN,
      ABILITIES.CASH_REGISTER,
      ABILITIES.ASSETS_COUNT_KITCHEN,
      ABILITIES.MEAT_KITCHEN_VIEW,
      ABILITIES.WITHDRAWALS_DECLARE,
      ABILITIES.OVERTIME_REGISTER_KITCHEN,
    ]));

    const labels = toolbarChips().map((chip) => chip.textContent);
    expect(labels).toEqual([
      'Contar el cierre del día',
      'Declarar mi caja',
      'Contar la vajilla',
      'Ver las carnes de cocina',
      'Anotar lo que llegó',
      'Mis ingresos',
    ]);
  });
});
