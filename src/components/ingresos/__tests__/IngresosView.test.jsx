import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import IngresosView from '../IngresosView';
import * as ingresosClient from '../../../services/ingresosClient';
import * as purchasesClient from '../../../services/purchasesClient';
import * as inventoryClient from '../../../services/inventoryClient';
import { ABILITIES } from '../../../services/permissions';

vi.mock('../../../services/dateStrings', () => ({ todayDateString: () => '2026-12-01' }));
vi.mock('../../../services/ingresosClient', () => ({
  listAllIngresos: vi.fn(),
  getIngreso: vi.fn(),
  createIngreso: vi.fn(),
  correctIngreso: vi.fn(),
  annulIngreso: vi.fn(),
  acceptIngreso: vi.fn(),
  rejectIngreso: vi.fn(),
  decideIngresos: vi.fn(),
  getKitchenSettings: vi.fn(),
}));
vi.mock('../../../services/purchasesClient', () => ({ listSuppliers: vi.fn() }));
vi.mock('../../../services/inventoryClient', () => ({ listInventory: vi.fn() }));

const OWNER = { id: 1, capabilities: { is_owner: true, role: 'owner' } };
const KITCHEN_HEAD = {
  id: 2,
  capabilities: { role: 'kitchen_head', abilities: [ABILITIES.INVENTORY_INGRESOS_REGISTER, ABILITIES.INVENTORY_INGRESOS_COUNT_KITCHEN] },
};

const ingreso = (overrides = {}) => ({
  id: 1,
  insumo: { id: 10, nombre: 'Harina', unidad: 'kg' },
  area: 'kitchen',
  quantity: '3',
  origen: 'compra',
  proveedor: 'Molino',
  note: '',
  status: 'pendiente',
  version: 1,
  anotado_por: { nombre: 'Ana', cargo: 'Jefe de cocina' },
  anotado_el: '2026-12-01',
  anotado_a: '10:30',
  decidido_por: null,
  decidido_el: null,
  motivo_rechazo: null,
  runfood: 'pendiente',
  ...overrides,
});

const listOk = (items) => ({ ok: true, status: 200, ingresos: items, data: { data: items, meta: { last_page: 1 } } });
const noSettings = { ok: false, status: 403, error: 'No' };
// El motor responde siempre 200 al guardar: el ingreso en data y el estado repetido en meta.
const savedWith = (overrides = {}, meta = {}) => ({
  ok: true,
  status: 200,
  data: { data: ingreso(overrides), meta: { id: 1, status: overrides.status || 'pendiente', version: 1, ...meta } },
});
const harinaSearch = () => inventoryClient.listInventory.mockResolvedValue({ ok: true, data: { items: [{ id: 10, name: 'Harina', unit: 'kg' }] } });

const renderView = (user = OWNER, props = {}) => render(<IngresosView user={user} onBack={() => {}} {...props} />);
const tabLabels = () => screen.getAllByRole('tab').map((tab) => tab.textContent);
const clickTab = (name) => fireEvent.click(screen.getByRole('tab', { name }));
const rows = () => screen.getAllByRole('listitem');

describe('IngresosView (Brief 63p)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ingresosClient.getKitchenSettings.mockResolvedValue(noSettings);
    purchasesClient.listSuppliers.mockResolvedValue({ ok: false, status: 403, error: 'No' });
    ingresosClient.listAllIngresos.mockResolvedValue(listOk([]));
  });

  describe('pestañas según el permiso', () => {
    it('la dueña entra en Por aprobar, con los más antiguos primero', async () => {
      ingresosClient.listAllIngresos.mockResolvedValue(listOk([
        ingreso({ id: 1, anotado_a: '10:30', insumo: { id: 10, nombre: 'Harina', unidad: 'kg' } }),
        ingreso({ id: 2, anotado_a: '09:00', insumo: { id: 11, nombre: 'Lentejas', unidad: 'kg' } }),
      ]));
      renderView();

      expect(tabLabels()).toEqual(['Por aprobar', 'Historial', 'Anotar', 'Mis ingresos']);
      expect(await screen.findByText('2 ingresos por aprobar')).toBeInTheDocument();
      expect(rows()[0].textContent).toContain('Lentejas');
      expect(rows()[0].textContent).toContain('Ana · Jefe de cocina · 01/12/2026 09:00');
      expect(rows()[0].textContent).toContain('Cocina · Compra · Molino');
      expect(screen.getAllByRole('button', { name: 'Aceptar' })).toHaveLength(2);
      expect(screen.getAllByRole('button', { name: 'Rechazar' })).toHaveLength(2);
    });

    it('un kitchen_head con register y sin approve ve Anotar y Mis ingresos, y no Por aprobar', () => {
      renderView(KITCHEN_HEAD);

      expect(tabLabels()).toEqual(['Anotar', 'Mis ingresos']);
      expect(screen.queryByRole('tab', { name: 'Por aprobar' })).toBeNull();
      expect(screen.getByRole('form', { name: 'Anotar ingreso' })).toBeInTheDocument();
      expect(ingresosClient.listAllIngresos).not.toHaveBeenCalled();
    });

    it('sin ninguno de los dos permisos explica quién puede ver los ingresos', () => {
      renderView({ id: 3, capabilities: { role: 'waiter', abilities: [ABILITIES.INVENTORY_VIEW] } });

      expect(screen.getByText(/Solo el dueño, la administración y los jefes de área/)).toBeInTheDocument();
      expect(screen.queryByRole('tablist')).toBeNull();
    });

    it('un aviso con fecha filtra Por aprobar por ese día', async () => {
      renderView(OWNER, { initialFecha: '2026-11-30' });

      await waitFor(() => expect(ingresosClient.listAllIngresos).toHaveBeenCalledWith({ status: 'pendiente', fecha: '2026-11-30' }));
    });

    it('la lista vacía y el error con reintento', async () => {
      ingresosClient.listAllIngresos.mockResolvedValueOnce(listOk([])).mockResolvedValueOnce({ ok: false, status: 403, error: 'No puedes ver los ingresos.' });
      renderView();
      expect(await screen.findByText('No hay ingresos pendientes')).toBeInTheDocument();

      clickTab('Historial');
      expect(await screen.findByText('No puedes ver los ingresos.')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
      await waitFor(() => expect(ingresosClient.listAllIngresos).toHaveBeenCalledTimes(3));
    });
  });

  describe('Por aprobar', () => {
    it('aceptar llama al cliente con la versión', async () => {
      ingresosClient.listAllIngresos.mockResolvedValue(listOk([ingreso({ id: 7, version: 2 })]));
      ingresosClient.acceptIngreso.mockResolvedValue({ ok: true, status: 200, data: { data: { aceptados: [7], resultados: [] } } });
      renderView();

      fireEvent.click(await screen.findByRole('button', { name: 'Aceptar' }));
      await waitFor(() => expect(ingresosClient.acceptIngreso).toHaveBeenCalledWith(7, 2));
      expect(await screen.findByText('Ingreso aceptado.')).toBeInTheDocument();
    });

    it('rechazar exige el motivo y lo envía con la versión', async () => {
      ingresosClient.listAllIngresos.mockResolvedValue(listOk([ingreso({ id: 7, version: 2 })]));
      ingresosClient.rejectIngreso.mockResolvedValue({ ok: true, status: 200, data: { data: { rechazados: [7], resultados: [] } } });
      renderView();

      fireEvent.click(await screen.findByRole('button', { name: 'Rechazar' }));
      const dialog = await screen.findByRole('dialog', { name: 'Rechazar ingreso' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Rechazar' }));
      expect(await within(dialog).findByText(/Escribe el motivo del rechazo/)).toBeInTheDocument();
      expect(ingresosClient.rejectIngreso).not.toHaveBeenCalled();

      fireEvent.change(within(dialog).getByLabelText('Motivo'), { target: { value: 'No llegó completo' } });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Rechazar' }));
      await waitFor(() => expect(ingresosClient.rejectIngreso).toHaveBeenCalledWith(7, 'No llegó completo', 2));
    });

    it('aceptar seleccionados confirma la cantidad y, tras decidir, solo sigue marcado el que falló', async () => {
      const both = [ingreso({ id: 1, version: 1 }), ingreso({ id: 2, version: 4, insumo: { id: 11, nombre: 'Lentejas', unidad: 'kg' } })];
      const lentejas = ingreso({ id: 2, version: 4, insumo: { id: 11, nombre: 'Lentejas', unidad: 'kg' } });
      const otra = ingreso({ id: 3, version: 1, insumo: { id: 12, nombre: 'Cebolla', unidad: 'kg' } });
      ingresosClient.listAllIngresos.mockResolvedValueOnce(listOk(both)).mockResolvedValue(listOk([lentejas, otra]));
      ingresosClient.decideIngresos.mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: { aceptados: [1], rechazados: [], resultados: [{ id: 1, ok: true, error: null }, { id: 2, ok: false, error: 'Este ingreso cambió después de que lo viste. Revísalo de nuevo.' }] } },
      });
      renderView();
      await screen.findAllByRole('listitem');

      fireEvent.click(screen.getByLabelText('Seleccionar Harina'));
      fireEvent.click(screen.getByLabelText('Seleccionar Lentejas'));
      expect(screen.getByText('2 ingresos seleccionados')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Aceptar seleccionados' }));

      const dialog = await screen.findByRole('dialog', { name: '¿Aceptar los ingresos seleccionados?' });
      expect(dialog.textContent).toContain('Vas a aceptar 2 ingresos');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Aceptar 2 ingresos' }));

      await waitFor(() => expect(ingresosClient.decideIngresos).toHaveBeenCalledWith({ accept: [{ id: 1, version: 1 }, { id: 2, version: 4 }] }));
      expect(await screen.findByText('Este ingreso cambió después de que lo viste. Revísalo de nuevo.')).toBeInTheDocument();
      expect(screen.getByText('Algunos ingresos no se pudieron decidir. Quedan marcados con su error.')).toBeInTheDocument();
      await waitFor(() => expect(screen.getByText('1 ingreso seleccionado')).toBeInTheDocument());
      expect(screen.getByLabelText('Seleccionar Lentejas')).toBeChecked();
      expect(screen.getByLabelText('Seleccionar Cebolla')).not.toBeChecked();
    });

    it('si aceptar varios sale bien para todos, la selección queda vacía', async () => {
      const both = [ingreso({ id: 1, version: 1 }), ingreso({ id: 2, version: 1, insumo: { id: 11, nombre: 'Lentejas', unidad: 'kg' } })];
      ingresosClient.listAllIngresos.mockResolvedValueOnce(listOk(both)).mockResolvedValue(listOk([]));
      ingresosClient.decideIngresos.mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: { aceptados: [1, 2], rechazados: [], resultados: [{ id: 1, ok: true, error: null }, { id: 2, ok: true, error: null }] } },
      });
      renderView();
      await screen.findAllByRole('listitem');

      fireEvent.click(screen.getByLabelText('Seleccionar Harina'));
      fireEvent.click(screen.getByLabelText('Seleccionar Lentejas'));
      fireEvent.click(screen.getByRole('button', { name: 'Aceptar seleccionados' }));
      fireEvent.click(within(await screen.findByRole('dialog', { name: '¿Aceptar los ingresos seleccionados?' })).getByRole('button', { name: 'Aceptar 2 ingresos' }));

      expect(await screen.findByText('Se aceptaron 2 ingresos.')).toBeInTheDocument();
      expect(screen.queryByText(/ingresos seleccionados/)).toBeNull();
      expect(await screen.findByText('No hay ingresos pendientes')).toBeInTheDocument();
    });

    it('ante un 409 muestra el mensaje y recarga la lista', async () => {
      ingresosClient.listAllIngresos.mockResolvedValue(listOk([ingreso({ id: 7, version: 2 })]));
      ingresosClient.acceptIngreso.mockResolvedValue({ ok: false, status: 409, error: 'Este ingreso ya fue decidido por Ana a las 14:05.', conflict: true });
      renderView();

      fireEvent.click(await screen.findByRole('button', { name: 'Aceptar' }));
      expect(await screen.findByText('Este ingreso ya fue decidido por Ana a las 14:05.')).toBeInTheDocument();
      await waitFor(() => expect(ingresosClient.listAllIngresos).toHaveBeenCalledTimes(2));
    });
  });

  describe('Historial', () => {
    it('muestra los eventos en orden y el estado en RunFood', async () => {
      ingresosClient.listAllIngresos.mockResolvedValue(listOk([
        ingreso({ id: 3, status: 'aceptado', runfood: 'sin_mapeo' }),
        ingreso({ id: 4, origen: 'traslado', runfood: null, insumo: { id: 12, nombre: 'Cebolla', unidad: 'kg' } }),
      ]));
      const detailOf = (id) => (id === 4
        ? { ...ingreso({ id: 4, status: 'pendiente', origen: 'traslado', runfood: null }), eventos: [] }
        : {
          ...ingreso({ id, status: 'aceptado', runfood: 'sin_mapeo' }),
          eventos: [
            { evento: 'creado', quien: { nombre: 'Ana' }, fecha: '2026-12-01', hora: '10:30', datos: { channel: 'app' } },
            { evento: 'corregido', quien: { nombre: 'Ana' }, fecha: '2026-12-01', hora: '11:00', datos: { before: { quantity: '3' }, after: { quantity: '5' } } },
            { evento: 'aceptado', quien: { nombre: 'Ana', cargo: 'Dueño' }, fecha: '2026-12-01', hora: '14:05', datos: {} },
          ],
        });
      ingresosClient.getIngreso.mockImplementation((id) => Promise.resolve({ ok: true, data: { data: detailOf(id) } }));
      renderView();
      clickTab('Historial');

      await screen.findAllByRole('listitem');
      expect(screen.getByText('Aceptado')).toBeInTheDocument();
      fireEvent.click(screen.getAllByRole('button', { name: 'Ver detalle' })[0]);

      const detail = await screen.findByRole('region', { name: 'Detalle del ingreso' });
      expect(await within(detail).findByText('Corregido (de 3 a 5)')).toBeInTheDocument();
      expect(within(detail).getByText('Anotado')).toBeInTheDocument();
      expect(within(detail).getByText('Aceptado por Ana a las 14:05')).toBeInTheDocument();
      expect(within(detail).getByText(/Sin artículo en RunFood: revisa el mapeo/)).toBeInTheDocument();

      fireEvent.click(screen.getAllByRole('button', { name: 'Ver detalle' })[1]);
      expect(await screen.findByText(/Traslado interno: no va a RunFood/)).toBeInTheDocument();
    });

    it('un rechazado dice el motivo y quién lo rechazó', async () => {
      ingresosClient.listAllIngresos.mockResolvedValue(listOk([ingreso({ id: 5, status: 'rechazado', motivo_rechazo: 'no llegó', decidido_por: { nombre: 'Ana' }, decidido_el: '2026-12-01' })]));
      ingresosClient.getIngreso.mockResolvedValue({ ok: true, data: { data: { ...ingreso({ id: 5, status: 'rechazado', motivo_rechazo: 'no llegó', decidido_por: { nombre: 'Ana' }, decidido_el: '2026-12-01' }), eventos: [{ evento: 'rechazado', datos: { reason: 'no llegó' }, fecha: '2026-12-01', hora: '12:00' }] } } });
      renderView();
      clickTab('Historial');
      fireEvent.click(await screen.findByRole('button', { name: 'Ver detalle' }));

      const detail = await screen.findByRole('region', { name: 'Detalle del ingreso' });
      expect(await within(detail).findByText('Rechazado: no llegó')).toBeInTheDocument();
      expect(within(detail).getByText('Motivo del rechazo: no llegó')).toBeInTheDocument();
      expect(within(detail).queryByText(/RunFood/)).toBeNull();
    });

    it('un aviso con id abre el detalle de ese ingreso', async () => {
      renderView(OWNER, { initialId: 42, initialFecha: '2026-11-30' });

      await waitFor(() => expect(ingresosClient.getIngreso).toHaveBeenCalledWith(42));
      expect(await screen.findByRole('region', { name: 'Detalle del ingreso' })).toBeInTheDocument();
    });
  });

  describe('Anotar', () => {
    it('anota lo que llegó con la unidad y dice que queda pendiente aunque el motor responda 200', async () => {
      purchasesClient.listSuppliers.mockResolvedValue({ ok: true, data: { data: [{ id: 2, name: 'Molino' }] } });
      harinaSearch();
      ingresosClient.createIngreso.mockResolvedValue(savedWith());
      renderView(KITCHEN_HEAD);

      fireEvent.change(screen.getByLabelText('Insumo'), { target: { value: 'Har' } });
      fireEvent.click(await screen.findByRole('button', { name: 'Harina (kg)' }));
      expect(screen.getByLabelText('Cantidad (kg)')).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('Cantidad (kg)'), { target: { value: '2,5' } });
      fireEvent.change(screen.getByLabelText('Nota (opcional)'), { target: { value: ' llegó tarde ' } });
      fireEvent.change(screen.getByLabelText('Proveedor (opcional)'), { target: { value: '2' } });
      fireEvent.click(screen.getByRole('button', { name: 'Anotar ingreso' }));

      await waitFor(() => expect(ingresosClient.createIngreso).toHaveBeenCalledWith(expect.objectContaining({
        inventory_item_id: 10, quantity: '2.5', location: 'kitchen', origen: 'compra', note: 'llegó tarde', supplier_id: '2', client_uuid: expect.any(String),
      })));
      expect(await screen.findByText('Anotado. Queda pendiente de aprobación.')).toBeInTheDocument();
      expect(screen.queryByText('Anotado y aceptado.')).toBeNull();
      expect(screen.getByLabelText('Área')).toHaveValue('kitchen');
    });

    it('si el motor lo acepta directo, con el mismo 200, dice anotado y aceptado', async () => {
      harinaSearch();
      ingresosClient.createIngreso.mockResolvedValue(savedWith({ status: 'aceptado' }));
      renderView();
      clickTab('Anotar');

      fireEvent.change(screen.getByLabelText('Insumo'), { target: { value: 'Har' } });
      fireEvent.click(await screen.findByRole('button', { name: 'Harina (kg)' }));
      fireEvent.change(screen.getByLabelText('Cantidad (kg)'), { target: { value: '2' } });
      fireEvent.click(screen.getByRole('button', { name: 'Anotar ingreso' }));

      expect(await screen.findByText('Anotado y aceptado.')).toBeInTheDocument();
      expect(screen.queryByText('Anotado. Queda pendiente de aprobación.')).toBeNull();
    });

    it('si el ingreso no trae estado, mira el estado que repite el motor en meta', async () => {
      harinaSearch();
      ingresosClient.createIngreso.mockResolvedValue(savedWith({ status: undefined }, { status: 'aceptado' }));
      renderView();
      clickTab('Anotar');

      fireEvent.change(screen.getByLabelText('Insumo'), { target: { value: 'Har' } });
      fireEvent.click(await screen.findByRole('button', { name: 'Harina (kg)' }));
      fireEvent.change(screen.getByLabelText('Cantidad (kg)'), { target: { value: '2' } });
      fireEvent.click(screen.getByRole('button', { name: 'Anotar ingreso' }));

      expect(await screen.findByText('Anotado y aceptado.')).toBeInTheDocument();
    });

    it('muestra el error del motor junto al campo', async () => {
      inventoryClient.listInventory.mockResolvedValue({ ok: true, data: { items: [{ id: 10, name: 'Harina', unit: 'kg' }] } });
      ingresosClient.createIngreso.mockResolvedValue({ ok: false, status: 422, error: 'Cocina solo guarda cortes de carne.', fieldErrors: { location: ['Cocina solo guarda cortes de carne.'] } });
      renderView(KITCHEN_HEAD);

      fireEvent.change(screen.getByLabelText('Insumo'), { target: { value: 'Har' } });
      fireEvent.click(await screen.findByRole('button', { name: 'Harina (kg)' }));
      fireEvent.change(screen.getByLabelText('Cantidad (kg)'), { target: { value: '2' } });
      fireEvent.click(screen.getByRole('button', { name: 'Anotar ingreso' }));

      expect((await screen.findAllByText('Cocina solo guarda cortes de carne.')).length).toBeGreaterThanOrEqual(2);
    });

    it('con cocina solo carne, cocina no ofrece cortes ni traslado desde bodega', async () => {
      ingresosClient.getKitchenSettings.mockResolvedValue({ ok: true, data: { data: { kitchen_meat_only: true } } });
      inventoryClient.listInventory.mockResolvedValue({ ok: true, data: { items: [
        { id: 21, name: 'Lomo', unit: 'kg', requires_lot: true },
        { id: 22, name: 'Papa', unit: 'kg', requires_lot: false },
      ] } });
      renderView(KITCHEN_HEAD);

      fireEvent.change(screen.getByLabelText('Insumo'), { target: { value: 'pa' } });
      expect(await screen.findByRole('button', { name: 'Papa (kg)' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Lomo (kg)' })).toBeNull();
      const origens = within(screen.getByLabelText('Origen')).getAllByRole('option').map((option) => option.textContent);
      expect(origens).toEqual(['Compra', 'Otro']);
    });

    it('sin cocina solo carne se ofrecen los cortes y el traslado', async () => {
      ingresosClient.getKitchenSettings.mockResolvedValue({ ok: true, data: { data: { kitchen_meat_only: false } } });
      inventoryClient.listInventory.mockResolvedValue({ ok: true, data: { items: [{ id: 21, name: 'Lomo', unit: 'kg', requires_lot: true }] } });
      renderView(KITCHEN_HEAD);

      fireEvent.change(screen.getByLabelText('Insumo'), { target: { value: 'lo' } });
      expect(await screen.findByRole('button', { name: 'Lomo (kg)' })).toBeInTheDocument();
      const origens = within(screen.getByLabelText('Origen')).getAllByRole('option').map((option) => option.textContent);
      expect(origens).toEqual(['Compra', 'Traslado desde bodega', 'Otro']);
    });

    it('quien puede aprobar elige entre las tres áreas', () => {
      renderView(OWNER);
      clickTab('Anotar');

      expect(within(screen.getByLabelText('Área')).getAllByRole('option').map((option) => option.textContent)).toEqual(['Bodega', 'Cocina', 'Salón']);
    });
  });

  describe('Mis ingresos', () => {
    const rejected = (overrides = {}) => listOk([ingreso({ id: 5, status: 'rechazado', motivo_rechazo: 'no llegó', version: 3, ...overrides })]);
    const correctedWith = (overrides = {}) => ({ ok: true, status: 200, data: { data: ingreso({ id: 5, status: 'pendiente', version: 4, ...overrides }), meta: { id: 5, status: 'pendiente', version: 4 } } });
    const openCorrection = async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Corregir' }));
      return screen.findByRole('form', { name: 'Corregir ingreso' });
    };

    it('un rechazado muestra el motivo, Corregir y Anular, y Corregir envía la versión', async () => {
      ingresosClient.listAllIngresos.mockResolvedValue(rejected());
      ingresosClient.correctIngreso.mockResolvedValue(correctedWith());
      renderView(KITCHEN_HEAD);
      clickTab('Mis ingresos');

      await waitFor(() => expect(ingresosClient.listAllIngresos).toHaveBeenCalledWith({ mine: true, fecha: '2026-12-01' }));
      expect(await screen.findByText('Motivo del rechazo: no llegó')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Corregir' }));
      fireEvent.change(await screen.findByLabelText('Cantidad (kg)'), { target: { value: '5' } });
      fireEvent.click(screen.getByRole('button', { name: 'Guardar corrección' }));

      await waitFor(() => expect(ingresosClient.correctIngreso).toHaveBeenCalledWith(5, expect.objectContaining({ inventory_item_id: 10, quantity: '5' }), 3));
      expect(await screen.findByText('Corregido. Queda pendiente de aprobación.')).toBeInTheDocument();
    });

    it('al corregir abre con el área del ingreso y la envía aunque solo cambie la cantidad', async () => {
      ingresosClient.listAllIngresos.mockResolvedValue(rejected({ area: 'kitchen' }));
      ingresosClient.correctIngreso.mockResolvedValue(correctedWith());
      renderView(KITCHEN_HEAD);
      clickTab('Mis ingresos');

      const form = await openCorrection();
      expect(within(form).getByLabelText('Área')).toHaveValue('kitchen');
      fireEvent.change(within(form).getByLabelText('Cantidad (kg)'), { target: { value: '5' } });
      fireEvent.click(within(form).getByRole('button', { name: 'Guardar corrección' }));

      await waitFor(() => expect(ingresosClient.correctIngreso).toHaveBeenCalledWith(5, expect.objectContaining({ location: 'kitchen', quantity: '5' }), 3));
    });

    it('un área que el usuario no puede elegir hoy se muestra elegida y se envía sin cambiarla', async () => {
      ingresosClient.listAllIngresos.mockResolvedValue(rejected({ area: 'lounge' }));
      ingresosClient.correctIngreso.mockResolvedValue(correctedWith({ area: 'lounge' }));
      renderView(KITCHEN_HEAD);
      clickTab('Mis ingresos');

      const form = await openCorrection();
      const area = within(form).getByLabelText('Área');
      expect(area).toHaveValue('lounge');
      expect(within(area).getAllByRole('option').map((option) => option.textContent)).toEqual(['Cocina', 'Salón']);
      fireEvent.change(within(form).getByLabelText('Cantidad (kg)'), { target: { value: '5' } });
      fireEvent.click(within(form).getByRole('button', { name: 'Guardar corrección' }));

      await waitFor(() => expect(ingresosClient.correctIngreso).toHaveBeenCalledWith(5, expect.objectContaining({ location: 'lounge' }), 3));
    });

    it('tras corregir bien el formulario se cierra y la lista se recarga', async () => {
      ingresosClient.listAllIngresos.mockResolvedValueOnce(rejected()).mockResolvedValue(listOk([ingreso({ id: 5, status: 'pendiente', version: 4 })]));
      ingresosClient.correctIngreso.mockResolvedValue(correctedWith());
      renderView(KITCHEN_HEAD);
      clickTab('Mis ingresos');

      const form = await openCorrection();
      fireEvent.change(within(form).getByLabelText('Cantidad (kg)'), { target: { value: '5' } });
      fireEvent.click(within(form).getByRole('button', { name: 'Guardar corrección' }));

      await waitFor(() => expect(ingresosClient.correctIngreso).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(screen.queryByRole('form', { name: 'Corregir ingreso' })).toBeNull());
      await waitFor(() => expect(ingresosClient.listAllIngresos).toHaveBeenCalledTimes(2));
      expect(await screen.findByText('Pendiente')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Guardar corrección' })).toBeNull();
    });

    it('al corregir elige el proveedor del ingreso por su nombre', async () => {
      purchasesClient.listSuppliers.mockResolvedValue({ ok: true, data: { data: [{ id: 2, name: 'Molino' }, { id: 3, name: 'El Trigal' }] } });
      ingresosClient.listAllIngresos.mockResolvedValue(rejected({ proveedor: 'El Trigal' }));
      ingresosClient.correctIngreso.mockResolvedValue(correctedWith());
      renderView(KITCHEN_HEAD);
      clickTab('Mis ingresos');

      fireEvent.click(await screen.findByRole('button', { name: 'Corregir' }));
      await waitFor(() => expect(screen.getByLabelText('Proveedor (opcional)')).toHaveValue('3'));
      fireEvent.change(screen.getByLabelText('Cantidad (kg)'), { target: { value: '5' } });
      fireEvent.click(screen.getByRole('button', { name: 'Guardar corrección' }));

      await waitFor(() => expect(ingresosClient.correctIngreso).toHaveBeenCalledWith(5, expect.objectContaining({ supplier_id: '3' }), 3));
    });

    it('al corregir no envía un proveedor vacío que borre el del ingreso', async () => {
      ingresosClient.listAllIngresos.mockResolvedValue(rejected({ proveedor: 'Molino' }));
      ingresosClient.correctIngreso.mockResolvedValue(correctedWith());
      renderView(KITCHEN_HEAD);
      clickTab('Mis ingresos');

      const form = await openCorrection();
      fireEvent.change(within(form).getByLabelText('Cantidad (kg)'), { target: { value: '5' } });
      fireEvent.click(within(form).getByRole('button', { name: 'Guardar corrección' }));

      await waitFor(() => expect(ingresosClient.correctIngreso).toHaveBeenCalledTimes(1));
      expect(ingresosClient.correctIngreso.mock.calls[0][1]).not.toHaveProperty('supplier_id');
    });

    it('anular pide confirmación', async () => {
      ingresosClient.listAllIngresos.mockResolvedValueOnce(listOk([ingreso({ id: 5, status: 'rechazado', motivo_rechazo: 'no llegó' })])).mockResolvedValue(listOk([ingreso({ id: 5, status: 'anulado' })]));
      ingresosClient.annulIngreso.mockResolvedValue({ ok: true, status: 200, data: { data: ingreso({ id: 5, status: 'anulado' }) } });
      renderView(KITCHEN_HEAD);
      clickTab('Mis ingresos');

      fireEvent.click(await screen.findByRole('button', { name: 'Anular' }));
      const dialog = await screen.findByRole('dialog', { name: '¿Anular el ingreso?' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Anular' }));

      await waitFor(() => expect(ingresosClient.annulIngreso).toHaveBeenCalledWith(5));
      expect(await screen.findByText('Ingreso anulado.')).toBeInTheDocument();
      expect(await screen.findByText('Anulado')).toBeInTheDocument();
    });

    it('si otro ya lo decidió, muestra el mensaje y recarga', async () => {
      ingresosClient.listAllIngresos.mockResolvedValue(listOk([ingreso({ id: 5, status: 'rechazado', motivo_rechazo: 'no llegó', version: 2 })]));
      ingresosClient.correctIngreso.mockResolvedValue({ ok: false, status: 409, error: 'Este ingreso cambió después de que lo viste. Revísalo de nuevo.', conflict: true });
      renderView(KITCHEN_HEAD);
      clickTab('Mis ingresos');

      fireEvent.click(await screen.findByRole('button', { name: 'Corregir' }));
      fireEvent.change(await screen.findByLabelText('Cantidad (kg)'), { target: { value: '5' } });
      fireEvent.click(screen.getByRole('button', { name: 'Guardar corrección' }));

      expect(await screen.findByText('Este ingreso cambió después de que lo viste. Revísalo de nuevo.')).toBeInTheDocument();
      await waitFor(() => expect(ingresosClient.listAllIngresos).toHaveBeenCalledTimes(2));
    });

    it('dice cuando no anotó ingresos hoy', async () => {
      renderView(KITCHEN_HEAD);
      clickTab('Mis ingresos');

      expect(await screen.findByText('No anotaste ingresos hoy')).toBeInTheDocument();
    });
  });
});
