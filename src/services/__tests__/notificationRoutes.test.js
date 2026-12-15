import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  ALLOWED_SCREENS,
  sanitizeActionParams,
  resolveNotificationRoute,
} from '../notificationRoutes';
import { todayDateString } from '../dateStrings';
import { ABILITIES } from '../permissions';
import * as apiClient from '../apiClient';

describe('notificationRoutes security and routing', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('ALLOWED_SCREENS whitelist', () => {
    it('contains strictly the permitted screens', () => {
      expect(ALLOWED_SCREENS.has('inventario')).toBe(true);
      expect(ALLOWED_SCREENS.has('pedido')).toBe(true);
      expect(ALLOWED_SCREENS.has('pedidos')).toBe(true);
      expect(ALLOWED_SCREENS.has('cierre_caja')).toBe(true);
      expect(ALLOWED_SCREENS.has('chat')).toBe(true);
      expect(ALLOWED_SCREENS.has('daily_close')).toBe(true);
      expect(ALLOWED_SCREENS.has('retiros')).toBe(true);
      expect(ALLOWED_SCREENS.has('withdrawals')).toBe(true);
      expect(ALLOWED_SCREENS.has('overtime')).toBe(true);
      expect(ALLOWED_SCREENS.has('horas_extra')).toBe(true);
      expect(ALLOWED_SCREENS.has('incidencia')).toBe(true);
      expect(ALLOWED_SCREENS.has('incidencias')).toBe(true);
      expect(ALLOWED_SCREENS.has('assets')).toBe(true);
      expect(ALLOWED_SCREENS.has('activos')).toBe(true);
      expect(ALLOWED_SCREENS.has('reserva')).toBe(true);
      expect(ALLOWED_SCREENS.has('mesas_abiertas')).toBe(true);
      expect(ALLOWED_SCREENS.has('ajustes_runfood')).toBe(true);
      expect(ALLOWED_SCREENS.has('diferencias_runfood')).toBe(true);
      expect(ALLOWED_SCREENS.has('carnes_cocina')).toBe(true);
      expect(ALLOWED_SCREENS.has('ingresos')).toBe(true);
      expect(ALLOWED_SCREENS.size).toBe(20);
    });
  });

  describe('sanitizeActionParams', () => {
    it('allows valid positive integer id', () => {
      expect(sanitizeActionParams({ id: 45 })).toEqual({ id: 45 });
      expect(sanitizeActionParams({ id: '12' })).toEqual({ id: 12 });
      expect(sanitizeActionParams({ id: -4 })).toEqual({});
      expect(sanitizeActionParams({ id: 'abc' })).toEqual({});
    });

    it('allows valid YYYY-MM-DD date and rejects malformed dates', () => {
      expect(sanitizeActionParams({ date: '2026-10-07' })).toEqual({ date: '2026-10-07' });
      expect(sanitizeActionParams({ date: '07-10-2026' })).toEqual({});
      expect(sanitizeActionParams({ date: '2026/10/07' })).toEqual({});
      expect(sanitizeActionParams({ date: 'invalid-date' })).toEqual({});
    });

    it('allows valid YYYY-MM month in mes or month', () => {
      expect(sanitizeActionParams({ mes: '2026-10' })).toEqual({ mes: '2026-10' });
      expect(sanitizeActionParams({ month: '2026-10' })).toEqual({ month: '2026-10' });
      expect(sanitizeActionParams({ mes: '2026-13' })).toEqual({});
    });

    it('allows valid subView in whitelist', () => {
      expect(sanitizeActionParams({ subView: 'daily_close' })).toEqual({ subView: 'daily_close' });
      expect(sanitizeActionParams({ subView: 'inventory' })).toEqual({ subView: 'inventory' });
      expect(sanitizeActionParams({ subView: 'withdrawals' })).toEqual({ subView: 'withdrawals' });
      expect(sanitizeActionParams({ subView: 'retiros' })).toEqual({ subView: 'withdrawals' });
      expect(sanitizeActionParams({ subView: 'overtime' })).toEqual({ subView: 'overtime' });
      expect(sanitizeActionParams({ subView: 'incidents' })).toEqual({ subView: 'incidents' });
      expect(sanitizeActionParams({ subView: 'assets' })).toEqual({ subView: 'assets' });
      expect(sanitizeActionParams({ subView: 'open_tables' })).toEqual({ subView: 'open_tables' });
      expect(sanitizeActionParams({ subView: 'evil_subview' })).toEqual({});
    });

    it('allows valid overtime status in whitelist and ignores invalid status (Brief 46p)', () => {
      expect(sanitizeActionParams({ status: 'pending' })).toEqual({ status: 'pending' });
      expect(sanitizeActionParams({ status: 'approved' })).toEqual({ status: 'approved' });
      expect(sanitizeActionParams({ status: 'rejected' })).toEqual({ status: 'rejected' });
      expect(sanitizeActionParams({ status: 'malicious' })).toEqual({});
    });

    it('never allows arbitrary URLs or script injections', () => {
      const sanitized = sanitizeActionParams({
        url: 'https://evil.com',
        redirect: 'javascript:alert(1)',
        html: '<script>alert(1)</script>',
        id: 9,
      });
      expect(sanitized).toEqual({ id: 9 });
      expect(sanitized.url).toBeUndefined();
      expect(sanitized.redirect).toBeUndefined();
    });
  });

  describe('resolveNotificationRoute', () => {
    beforeEach(() => {
      vi.spyOn(apiClient, 'getStoredUser').mockReturnValue({
        id: 1,
        capabilities: { is_owner: true, role: 'owner' },
      });
    });

    it('rejects disallowed screens returning null', () => {
      expect(resolveNotificationRoute('external_url', {})).toBeNull();
      expect(resolveNotificationRoute('settings', {})).toBeNull();
      expect(resolveNotificationRoute('../../admin', {})).toBeNull();
    });

    it('resolves inventario to negocios tab with inventory subview', () => {
      const route = resolveNotificationRoute('inventario', { id: 15 });
      expect(route).toEqual({
        tab: 'mas',
        subView: 'inventory',
        params: { id: 15 },
      });
    });

    it('resolves inventario with assets subView to assets screen (Brief 38p)', () => {
      const route = resolveNotificationRoute('inventario', { subView: 'assets', tab: 'count' });
      expect(route).toEqual({
        tab: 'mas',
        subView: 'assets',
        params: { subView: 'assets', tab: 'count' },
      });
    });

    it('resolves assets and activos screens to assets subview (Brief 38p)', () => {
      expect(resolveNotificationRoute('assets', { tab: 'count' })).toEqual({
        tab: 'mas',
        subView: 'assets',
        params: { tab: 'count' },
      });
      expect(resolveNotificationRoute('activos')).toEqual({
        tab: 'mas',
        subView: 'assets',
        params: {},
      });
    });

    it('resolves incidencia screen with id to negocios incidents subview (Brief 37p)', () => {
      const route = resolveNotificationRoute('incidencia', { id: 42 });
      expect(route).toEqual({
        tab: 'mas',
        subView: 'incidents',
        params: { id: 42 },
      });
      expect(resolveNotificationRoute('incidencias')).toEqual({
        tab: 'mas',
        subView: 'incidents',
        params: {},
      });
    });

    it('resolves overtime and horas_extra to overtime screen (Brief 36p)', () => {
      expect(resolveNotificationRoute('overtime', { mes: '2026-10' })).toEqual({
        tab: 'mas',
        subView: 'overtime',
        params: { mes: '2026-10' },
      });
      expect(resolveNotificationRoute('horas_extra')).toEqual({
        tab: 'mas',
        subView: 'overtime',
        params: {},
      });
    });

    it('resolves overtime with pending status and ignores invalid status (Brief 46p)', () => {
      expect(resolveNotificationRoute('overtime', { status: 'pending' })).toEqual({
        tab: 'mas',
        subView: 'overtime',
        params: { status: 'pending' },
      });
      expect(resolveNotificationRoute('horas_extra', { status: 'inyeccion_no_permitida' })).toEqual({
        tab: 'mas',
        subView: 'overtime',
        params: {},
      });
    });

    it('resolves daily_close screen directly to negocios daily_close', () => {
      const route = resolveNotificationRoute('daily_close', {});
      expect(route).toEqual({
        tab: 'mas',
        subView: 'daily_close',
        params: {},
      });
    });

    it('resolves retiros and withdrawals to negocios withdrawals subview (Brief 32p)', () => {
      expect(resolveNotificationRoute('retiros', { id: 10 })).toEqual({
        tab: 'mas',
        subView: 'withdrawals',
        params: { id: 10 },
      });
      expect(resolveNotificationRoute('withdrawals')).toEqual({
        tab: 'mas',
        subView: 'withdrawals',
        params: {},
      });
    });

    it('resolves cierre_caja to cashclose subview for user with cash.review (owner or admin)', () => {
      const adminUser = {
        id: 1,
        capabilities: { role: 'admin', abilities: [ABILITIES.CASH_REVIEW, ABILITIES.CASH_REGISTER] },
      };
      const route = resolveNotificationRoute('cierre_caja', { date: '2026-10-07' }, adminUser);
      expect(route).toEqual({
        tab: 'mas',
        subView: 'cashclose',
        params: { date: '2026-10-07' },
      });
    });

    it('resolves cierre_caja to caja tab for lounge head (cash.register without cash.review) (Brief 73p)', () => {
      const loungeHeadUser = {
        id: 5,
        capabilities: { role: 'lounge_head', abilities: [ABILITIES.CASH_REGISTER] },
      };
      const route = resolveNotificationRoute('cierre_caja', { date: '2026-11-02' }, loungeHeadUser);
      expect(route).toEqual({
        tab: 'caja',
        params: { date: '2026-11-02' },
      });
    });

    it('resolves cierre_caja using stored user if userContext is not passed', () => {
      vi.spyOn(apiClient, 'getStoredUser').mockReturnValue({
        id: 5,
        capabilities: { role: 'lounge_head', abilities: [ABILITIES.CASH_REGISTER] },
      });

      const route = resolveNotificationRoute('cierre_caja', { date: '2026-11-02' });
      expect(route).toEqual({
        tab: 'caja',
        params: { date: '2026-11-02' },
      });
    });

    it('resolves mesas_abiertas with fecha to the cash close detail for owner or admin (Brief 47p)', () => {
      const ownerUser = {
        id: 1,
        capabilities: { is_owner: true, role: 'owner', abilities: [ABILITIES.CASH_REVIEW, ABILITIES.CASH_REGISTER] },
      };

      expect(resolveNotificationRoute('mesas_abiertas', { fecha: '2026-11-09' }, ownerUser)).toEqual({
        tab: 'mas',
        subView: 'cashclose',
        params: { fecha: '2026-11-09' },
      });
    });

    it('resolves mesas_abiertas to the chat for a lounge head without Más (Brief 73p)', () => {
      const loungeHeadUser = {
        id: 5,
        capabilities: { role: 'lounge_head', abilities: [ABILITIES.CASH_REGISTER, ABILITIES.TABLES_VIEW] },
      };

      expect(resolveNotificationRoute('mesas_abiertas', { fecha: '2026-11-09' }, loungeHeadUser)).toEqual({
        tab: 'ualdo',
        params: {},
      });
    });

    it('ignores parameters that sanitizeActionParams does not allow (Brief 47p)', () => {
      const ownerUser = {
        id: 1,
        capabilities: { is_owner: true, role: 'owner', abilities: [ABILITIES.CASH_REVIEW] },
      };

      const route = resolveNotificationRoute(
        'mesas_abiertas',
        {
          fecha: '09-11-2026',
          url: 'https://evil.example',
          redirect: 'javascript:alert(1)',
          id: 'abc',
        },
        ownerUser
      );

      expect(route).toEqual({
        tab: 'mas',
        subView: 'open_tables',
        params: {},
      });
    });

    it('resolves pedidos and pedido to the Pedidos subview of Negocios (Brief 22p)', () => {
      expect(resolveNotificationRoute('pedidos')).toEqual({
        tab: 'mas',
        subView: 'pedidos',
        params: {},
      });
      expect(resolveNotificationRoute('pedido', { id: 101 })).toEqual({
        tab: 'mas',
        subView: 'pedidos',
        params: { id: 101 },
      });
    });

    it('resolves reserva with id to the detail and without id to the agenda (Brief 39p)', () => {
      expect(resolveNotificationRoute('reserva', { id: 77 })).toEqual({
        tab: 'mas',
        subView: 'reservations',
        params: { id: 77 },
      });
      expect(resolveNotificationRoute('reserva')).toEqual({
        tab: 'mas',
        subView: 'reservations',
        params: {},
      });
    });

    it('resolves ajustes_runfood with fecha and discards other parameters (Brief 48p)', () => {
      expect(resolveNotificationRoute('ajustes_runfood', { fecha: '2026-11-24' })).toEqual({
        tab: 'mas',
        subView: 'ajustes_runfood',
        params: { fecha: '2026-11-24' },
      });

      expect(
        resolveNotificationRoute('ajustes_runfood', {
          fecha: '24-11-2026',
          url: 'https://evil.example',
          redirect: 'javascript:alert(1)',
          id: 77,
        })
      ).toEqual({
        tab: 'mas',
        subView: 'ajustes_runfood',
        params: {},
      });
    });

    it('resolves carnes_cocina with valid fecha and falls back to today when invalid (Brief 67p / 73p)', () => {
      const today = todayDateString();
      const cookUser = { id: 2, capabilities: { role: 'kitchen_staff', abilities: [ABILITIES.MEAT_SHEET_FILL] } };

      expect(ALLOWED_SCREENS.has('carnes_cocina')).toBe(true);
      expect(resolveNotificationRoute('carnes_cocina', { fecha: '2026-11-30' }, cookUser)).toEqual({
        tab: 'carnes',
        params: { fecha: '2026-11-30' },
      });
      expect(
        resolveNotificationRoute('carnes_cocina', {
          fecha: '2026-02-30',
          url: 'https://evil.example',
          id: 99,
        }, cookUser)
      ).toEqual({
        tab: 'carnes',
        params: { fecha: today },
      });
      expect(resolveNotificationRoute('carnes_cocina', { fecha: '30-11-2026' }, cookUser)).toEqual({
        tab: 'carnes',
        params: { fecha: today },
      });
      expect(resolveNotificationRoute('carnes_cocina', {}, cookUser)).toEqual({
        tab: 'carnes',
        params: { fecha: today },
      });
      expect(resolveNotificationRoute('carnes_cocina', { fecha: '2026-11-30' }, { id: 3, capabilities: { role: 'lounge_head', abilities: [] } })).toEqual({
        tab: 'ualdo',
        params: {},
      });
    });

    it('resolves chat to asistente tab', () => {
      expect(resolveNotificationRoute('chat')).toEqual({
        tab: 'ualdo',
        params: {},
      });
    });
  });
});

describe('notificationRoutes con personal de base (Brief 69p)', () => {
  const kitchenStaff = {
    id: 21,
    capabilities: { role: 'kitchen_staff', abilities: [ABILITIES.MEAT_SHEET_FILL] },
  };
  const kitchenHead = {
    id: 7,
    capabilities: { role: 'kitchen_head', abilities: [ABILITIES.MEAT_SHEET_FILL] },
  };
  const loungeHead = {
    id: 6,
    capabilities: { role: 'lounge_head', abilities: [ABILITIES.CASH_REGISTER] },
  };
  const MORE_SCREENS = [
    ['inventario', { subView: 'daily_close' }],
    ['pedidos', { id: 5 }],
    ['cierre_caja', { date: '2026-11-02' }],
    ['daily_close', { fecha: '2026-11-02' }],
    ['retiros', {}],
    ['incidencia', { id: 9 }],
    ['assets', {}],
    ['reserva', {}],
    ['mesas_abiertas', { fecha: '2026-11-02' }],
    ['ajustes_runfood', { fecha: '2026-11-02' }],
    ['diferencias_runfood', { fecha: '2026-11-02' }],
  ];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('toda pantalla que lleva a Más abre Ualdo sin subvista ni parámetros para un empleado', () => {
    for (const [screen, params] of MORE_SCREENS) {
      expect(resolveNotificationRoute(screen, params, kitchenStaff)).toEqual({ tab: 'ualdo', params: {} });
    }
  });

  it('lee el cargo también en user.role y aplica a lounge_staff y staff', () => {
    for (const role of ['kitchen_staff', 'lounge_staff', 'staff']) {
      expect(resolveNotificationRoute('inventario', {}, { id: 3, role })).toEqual({ tab: 'ualdo', params: {} });
    }
  });

  it('usa el usuario guardado si no se pasa el contexto, como hace el panel de avisos', () => {
    vi.spyOn(apiClient, 'getStoredUser').mockReturnValue(kitchenStaff);

    expect(resolveNotificationRoute({ screen: 'pedidos', params: { id: 5 } })).toEqual({ tab: 'ualdo', params: {} });
  });

  it('carnes_cocina sigue llevando a Carnes y el chat sigue llevando a Ualdo', () => {
    expect(resolveNotificationRoute('carnes_cocina', { fecha: '2026-11-30' }, kitchenStaff)).toEqual({
      tab: 'carnes',
      params: { fecha: '2026-11-30' },
    });
    expect(resolveNotificationRoute('chat', {}, kitchenStaff)).toEqual({ tab: 'ualdo', params: {} });
  });

  it('un aviso que iba a Más lleva al chat para un jefe de cocina o salón (Brief 73p)', () => {
    expect(resolveNotificationRoute('inventario', { subView: 'daily_close' }, kitchenHead)).toEqual({
      tab: 'ualdo',
      params: {},
    });
    expect(resolveNotificationRoute('pedidos', { id: 5 }, loungeHead)).toEqual({
      tab: 'ualdo',
      params: {},
    });
  });

  it('administración y dueño no cambian su destino', () => {
    const admin = { id: 1, capabilities: { role: 'admin', abilities: [ABILITIES.CASH_REVIEW] } };
    const owner = { id: 2, capabilities: { is_owner: true, role: 'owner' } };

    for (const user of [admin, owner]) {
      expect(resolveNotificationRoute('cierre_caja', { date: '2026-11-02' }, user).tab).toBe('mas');
      expect(resolveNotificationRoute('ajustes_runfood', {}, user)).toEqual({
        tab: 'mas',
        subView: 'ajustes_runfood',
        params: {},
      });
    }
  });

  it('un dueño con un cargo de base no se redirige', () => {
    const owner = { id: 2, role: 'staff', capabilities: { is_owner: true } };

    expect(resolveNotificationRoute('pedidos', {}, owner).tab).toBe('mas');
  });

  it('la lista blanca y la validación de parámetros siguen igual', () => {
    expect(ALLOWED_SCREENS.has('cierre_inventario')).toBe(false);
    expect(resolveNotificationRoute('cierre_inventario', {}, kitchenStaff)).toBeNull();
    expect(resolveNotificationRoute('chat', { url: 'https://evil.example', id: 3 }, kitchenStaff)).toEqual({
      tab: 'ualdo',
      params: { id: 3 },
    });
  });
});

describe('notificationRoutes con ingresos (Brief 63p)', () => {
  const owner = { id: 1, capabilities: { is_owner: true, role: 'owner' } };
  const kitchenStaff = { id: 2, capabilities: { role: 'kitchen_staff', abilities: [ABILITIES.INVENTORY_INGRESOS_REGISTER] } };

  it('con un id válido abre el detalle del ingreso para la dueña', () => {
    expect(resolveNotificationRoute({ screen: 'ingresos', params: { id: '42', url: 'https://evil.example' } }, {}, owner)).toEqual({
      tab: 'mas',
      subView: 'ingresos',
      params: { id: 42 },
    });
  });

  it('con una fecha válida filtra por aprobar', () => {
    expect(resolveNotificationRoute('ingresos', { fecha: '2026-11-30' }, owner)).toEqual({
      tab: 'mas',
      subView: 'ingresos',
      params: { fecha: '2026-11-30' },
    });
  });

  it('con parámetros inválidos los descarta', () => {
    expect(resolveNotificationRoute('ingresos', { id: 'abc', fecha: '30/11/2026', status: 'otro' }, owner)).toEqual({
      tab: 'mas',
      subView: 'ingresos',
      params: {},
    });
  });

  it('el aviso de rechazo a un kitchen_staff abre el chat (Brief 69p)', () => {
    expect(resolveNotificationRoute('ingresos', { id: 42 }, kitchenStaff)).toEqual({ tab: 'ualdo', params: {} });
  });
});
