import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CashDeclarationView from '../CashDeclarationView';
import CashDeclarationForm from '../CashDeclarationForm';
import * as apiClient from '../../../../services/apiClient';
import * as cashCloseClient from '../../../../services/cashCloseClient';
import { ABILITIES } from '../../../../services/permissions';

describe('CashDeclarationView & CashDeclarationForm (Brief 35p)', () => {
  // Brief 77_fix del motor: cada grupo de "medios" trae sus medios individuales
  // con la etiqueta corta que muestra el jefe, igual que en el papel del Libro.
  const MEDIOS_CIEGOS = [
    {
      medio: 'efectivo',
      etiqueta: 'efectivo',
      esperado: null,
      declarado: null,
      diferencia: null,
      medios: [{ medio: 'efectivo', etiqueta: 'Efectivo', declarado: null }],
    },
    {
      medio: 'tarjetas',
      etiqueta: 'tarjetas',
      esperado: null,
      declarado: null,
      diferencia: null,
      medios: [
        { medio: 'credito', etiqueta: 'Crédito', declarado: null },
        { medio: 'debito', etiqueta: 'Débito', declarado: null },
        { medio: 'diners', etiqueta: 'Diners', declarado: null },
      ],
    },
    {
      medio: 'transferencias',
      etiqueta: 'transferencias',
      esperado: null,
      declarado: null,
      diferencia: null,
      medios: [
        { medio: 'pichincha', etiqueta: 'Pichincha', declarado: null },
        { medio: 'de_una', etiqueta: 'De Una', declarado: null },
        { medio: 'internacional', etiqueta: 'Internacional', declarado: null },
      ],
    },
    {
      medio: 'decoracion',
      etiqueta: 'decoración',
      esperado: null,
      declarado: null,
      diferencia: null,
      medios: [
        { medio: 'decoracion_efectivo', etiqueta: 'En efectivo', declarado: null },
        { medio: 'decoracion_tarjeta', etiqueta: 'Con tarjeta', declarado: null },
        { medio: 'decoracion_transferencia', etiqueta: 'Por transferencia', declarado: null },
      ],
    },
  ];

  // Motor viejo (Brief 77): grupos sin la lista de medios individuales.
  const MEDIOS_SIN_LISTA = [
    { medio: 'efectivo', etiqueta: 'efectivo', esperado: null, declarado: null, diferencia: null },
    { medio: 'tarjetas', etiqueta: 'tarjetas', esperado: null, declarado: null, diferencia: null },
    { medio: 'transferencias', etiqueta: 'transferencias', esperado: null, declarado: null, diferencia: null },
    { medio: 'decoracion', etiqueta: 'decoración', esperado: null, declarado: null, diferencia: null },
  ];

  const MEDIOS_INDIVIDUALES = [
    'credito', 'debito', 'diners',
    'pichincha', 'de_una', 'internacional',
    'decoracion_efectivo', 'decoracion_tarjeta', 'decoracion_transferencia',
  ];

  // Copia los grupos del motor y rellena esperado/declarado donde el mapa indica.
  const conMontos = (mapa) => MEDIOS_CIEGOS.map((grupo) => ({
    ...grupo,
    esperado: mapa[grupo.medio] ?? null,
    declarado: mapa[grupo.medio] ?? null,
    diferencia: mapa[grupo.medio] === null || mapa[grupo.medio] === undefined ? null : 0,
    medios: grupo.medios.map((m) => ({
      ...m,
      esperado: mapa[m.medio] ?? null,
      declarado: mapa[m.medio] ?? null,
    })),
  }));

  const asHead = () => vi.spyOn(apiClient, 'getStoredUser').mockReturnValue({
    id: 15,
    capabilities: { abilities: [ABILITIES.CASH_REGISTER] },
  });

  const mockBorradorDeclaration = {
    fecha: '2026-11-02',
    estado: 'borrador',
    head_declaration: true,
    a_ciegas: true,
    recount_count: 0,
    declared_by: null,
    propinas: null,
    total_vendido: null,
    medios: MEDIOS_CIEGOS,
  };

  const mockCerradoDeclaration = {
    fecha: '2026-11-02',
    estado: 'cerrado',
    head_declaration: true,
    recount_count: 0,
    declared_by: 'Carlos',
    propinas: 15.0,
    salidas: [
      { id: 1, tipo: 'pago_efectivo', etiqueta: 'pago en efectivo', a_quien: 'Hielo', monto: 40.0, nota: '', registrado_por: 'Carlos', hora: '21:10', es_mio: true },
    ],
    medios: conMontos({
      efectivo: 185.0,
      credito: 486.37,
      tarjetas: 486.37,
      transferencias: 24.5,
      pichincha: 24.5,
      decoracion: 30.75,
      decoracion_efectivo: 30.75,
    }),
    // Claves sensibles del motor que el jefe NUNCA debe ver
    tarjeta_neto: 450.25,
    gastos_del_libro: 120.0,
    comisiones: 36.12,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Acceso y permisos', () => {
    it('bloquea a usuarios sin cash.register', () => {
      vi.spyOn(apiClient, 'getStoredUser').mockReturnValue({
        id: 30,
        capabilities: { abilities: [ABILITIES.SUPPLY_REQUEST] },
      });

      render(<CashDeclarationView />);
      expect(screen.getByText('Acceso Restringido')).toBeInTheDocument();
      expect(screen.getByText(/Esta sección le corresponde al jefe de salón/i)).toBeInTheDocument();
    });

    it('permite acceso al usuario con cash.register y carga la declaración de hoy', async () => {
      asHead();

      const getSpy = vi.spyOn(cashCloseClient, 'getDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: mockBorradorDeclaration },
      });

      render(<CashDeclarationView />);

      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledWith('hoy');
        expect(screen.getByText('Mi cierre de caja')).toBeInTheDocument();
        expect(screen.getByText('Por declarar')).toBeInTheDocument();
      });
    });
  });

  describe('Caja que todavía no llega de RunFood (Brief 70p_fix)', () => {
    it('muestra el aviso de RunFood en lugar del error y mantiene Hoy y Ayer', async () => {
      asHead();
      vi.spyOn(cashCloseClient, 'getDeclaration').mockResolvedValue({ ok: false, status: 404, notReady: true });

      render(<CashDeclarationView />);

      expect(await screen.findByText('La caja de este día todavía no llega de RunFood')).toBeInTheDocument();
      expect(screen.getByText(/Primero cierra la caja en RunFood/)).toBeInTheDocument();
      expect(screen.getByText('Esperando a RunFood')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.queryByText('Enviar cierre')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Hoy' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Ayer' })).toBeInTheDocument();
    });

    it('Revisar de nuevo vuelve a consultar y muestra el formulario cuando llega', async () => {
      asHead();
      const getSpy = vi.spyOn(cashCloseClient, 'getDeclaration')
        .mockResolvedValueOnce({ ok: false, status: 404, notReady: true })
        .mockResolvedValueOnce({ ok: true, status: 200, data: { data: mockBorradorDeclaration } });

      render(<CashDeclarationView />);

      fireEvent.click(await screen.findByRole('button', { name: 'Revisar de nuevo' }));

      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledTimes(2);
        expect(screen.getByText('Por declarar')).toBeInTheDocument();
      });
      expect(screen.queryByText('La caja de este día todavía no llega de RunFood')).not.toBeInTheDocument();
    });
  });

  describe('Error al cargar el cierre (auditoría 72p_fix)', () => {
    it('muestra solo el error, sin formulario ni aviso de actualizar Ualdo', async () => {
      asHead();
      vi.spyOn(cashCloseClient, 'getDeclaration').mockResolvedValue({
        ok: false,
        status: 500,
        error: 'No se pudo cargar la información del cierre.',
      });

      render(<CashDeclarationView />);

      expect(await screen.findByText('No se pudo cargar la información del cierre.')).toBeInTheDocument();
      expect(screen.queryByText('Actualiza Ualdo para declarar este cierre.')).not.toBeInTheDocument();
      expect(screen.queryByText('Enviar cierre')).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/Efectivo contado/i)).not.toBeInTheDocument();
    });
  });

  describe('Selector de fecha y vistas cerrada / revisión', () => {
    it('alterna entre Hoy y Ayer consultando getDeclaration', async () => {
      asHead();

      const getSpy = vi.spyOn(cashCloseClient, 'getDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: mockBorradorDeclaration },
      });

      render(<CashDeclarationView />);

      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledWith('hoy');
      });

      fireEvent.click(screen.getByRole('button', { name: 'Ayer' }));

      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledWith('ayer');
      });
    });

    it('muestra el estado cerrado con Declarado por y oculta netos, gastos y comisiones', async () => {
      asHead();

      vi.spyOn(cashCloseClient, 'getDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: mockCerradoDeclaration },
      });

      render(<CashDeclarationView />);

      await waitFor(() => {
        expect(screen.getByText('Cerrado')).toBeInTheDocument();
        expect(screen.getByText('Carlos')).toBeInTheDocument();
        expect(screen.getByText('Resumen declarado')).toBeInTheDocument();
      });

      // Verificación estricta de privacidad: nunca se renderizan gastos, comisiones ni netos
      expect(screen.queryByText(/450\.25/)).not.toBeInTheDocument();
      expect(screen.queryByText(/120\.0/)).not.toBeInTheDocument();
      expect(screen.queryByText(/36\.12/)).not.toBeInTheDocument();
      expect(screen.queryByText(/comision/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/gastos/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/neto/i)).not.toBeInTheDocument();
    });

    it('el resumen cerrado sigue mostrando Esp y Decl con sus montos', async () => {
      asHead();

      vi.spyOn(cashCloseClient, 'getDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: mockCerradoDeclaration },
      });

      const { container } = render(<CashDeclarationView />);

      await waitFor(() => {
        expect(screen.getByText('Resumen declarado')).toBeInTheDocument();
      });

      expect(container.textContent).toContain('Esp: USD 185,00');
      expect(container.textContent).toContain('Decl: USD 185,00');
      expect(container.textContent).toContain('Esp: USD 486,37');
      expect(container.textContent).toContain('Decl: USD 486,37');
      expect(container.textContent).toContain('Propinas declaradas');
      expect(container.textContent).toContain('USD 15,00');
      expect(container.textContent).toContain('Salidas registradas');
      expect(container.textContent).toContain('USD 40,00');
    });

    it('omite Esp en el grupo cuyo esperado llega en null', async () => {
      asHead();

      vi.spyOn(cashCloseClient, 'getDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: {
          data: {
            ...mockCerradoDeclaration,
            medios: [
              { ...MEDIOS_CIEGOS[0], declarado: 185.0, diferencia: null },
              { ...MEDIOS_SIN_LISTA[1], esperado: 486.37, declarado: 486.37, diferencia: 0 },
            ],
          },
        },
      });

      const { container } = render(<CashDeclarationView />);

      await waitFor(() => {
        expect(screen.getByText('Resumen declarado')).toBeInTheDocument();
      });

      expect((container.textContent.match(/Esp:/g) || []).length).toBe(1);
      expect(container.textContent).toContain('Esp: USD 486,37');
      expect(container.textContent).toContain('Decl: USD 185,00');
      expect(container.textContent).not.toContain('Pendiente');
      expect(container.textContent).not.toContain('Esp: USD 0,00');
    });
  });

  describe('CashDeclarationForm - un campo por medio (Brief 72p_fix)', () => {
    it('pinta un campo por cada medio del grupo, más Efectivo contado y Propinas', () => {
      const { container } = render(
        <CashDeclarationForm declaration={mockBorradorDeclaration} fecha="hoy" onSuccess={vi.fn()} />
      );

      // Los 9 medios individuales del motor (3 tarjetas, 3 transferencias, 3 decoración)
      for (const medio of MEDIOS_INDIVIDUALES) {
        expect(container.querySelector(`#medio_${medio}`)).toBeInTheDocument();
      }
      expect(screen.getByLabelText('Crédito')).toBeInTheDocument();
      expect(screen.getByLabelText('Débito')).toBeInTheDocument();
      expect(screen.getByLabelText('Diners')).toBeInTheDocument();
      expect(screen.getByLabelText('Pichincha')).toBeInTheDocument();
      expect(screen.getByLabelText('De Una')).toBeInTheDocument();
      expect(screen.getByLabelText('Internacional')).toBeInTheDocument();
      expect(screen.getByLabelText('En efectivo')).toBeInTheDocument();
      expect(screen.getByLabelText('Con tarjeta')).toBeInTheDocument();
      expect(screen.getByLabelText('Por transferencia')).toBeInTheDocument();

      // El efectivo y las propinas siguen siendo un solo campo cada uno
      expect(screen.getByLabelText(/Efectivo contado/i)).toBeInTheDocument();
      expect(screen.getByLabelText('Propinas')).toBeInTheDocument();
      expect(container.querySelectorAll('input')).toHaveLength(11);

      // Los grupos solo titulan el bloque; Decoración conserva su ayuda
      expect(screen.getByText('Tarjetas')).toBeInTheDocument();
      expect(screen.getByText('Transferencias')).toBeInTheDocument();
      expect(screen.getByText('Decoración')).toBeInTheDocument();
      expect(screen.getByText('Lo cobrado por decoración (efectivo, tarjeta y transferencia)')).toBeInTheDocument();

      // Ningún nombre de grupo es un campo del formulario
      expect(screen.queryByLabelText('tarjetas')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('transferencias')).not.toBeInTheDocument();
      expect(container.querySelector('#medio_tarjetas')).not.toBeInTheDocument();
      expect(container.querySelector('#medio_decoracion')).not.toBeInTheDocument();
    });

    it('manda los 9 medios individuales con 0.00 en los vacíos y ningún nombre de grupo', async () => {
      const submitSpy = vi.spyOn(cashCloseClient, 'submitDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: { estado: 'cerrado' } },
      });

      render(
        <CashDeclarationForm declaration={mockBorradorDeclaration} fecha="hoy" onSuccess={vi.fn()} />
      );

      fireEvent.change(screen.getByLabelText(/Efectivo contado/i), { target: { value: '200.00' } });
      fireEvent.change(screen.getByLabelText('Crédito'), { target: { value: '486.37' } });
      fireEvent.change(screen.getByLabelText('Pichincha'), { target: { value: '24.50' } });
      fireEvent.change(screen.getByLabelText('Por transferencia'), { target: { value: '12' } });
      fireEvent.change(screen.getByLabelText('Propinas'), { target: { value: '18.50' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enviar cierre' }));

      await waitFor(() => {
        expect(submitSpy).toHaveBeenCalledWith('hoy', {
          efectivo_contado: '200.00',
          propinas: '18.50',
          medios: [
            { medio: 'credito', monto: '486.37' },
            { medio: 'debito', monto: '0.00' },
            { medio: 'diners', monto: '0.00' },
            { medio: 'pichincha', monto: '24.50' },
            { medio: 'de_una', monto: '0.00' },
            { medio: 'internacional', monto: '0.00' },
            { medio: 'decoracion_efectivo', monto: '0.00' },
            { medio: 'decoracion_tarjeta', monto: '0.00' },
            { medio: 'decoracion_transferencia', monto: '12' },
          ],
        });
      });

      const enviados = submitSpy.mock.calls[0][1].medios.map((m) => m.medio);
      expect(enviados).toHaveLength(9);
      expect(enviados).not.toContain('tarjetas');
      expect(enviados).not.toContain('transferencias');
      expect(enviados).not.toContain('decoracion');
    });

    it('avisa de actualizar Ualdo y deshabilita Enviar si el motor no manda la lista', async () => {
      const submitSpy = vi.spyOn(cashCloseClient, 'submitDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: { estado: 'cerrado' } },
      });

      const { container } = render(
        <CashDeclarationForm
          declaration={{ ...mockBorradorDeclaration, medios: MEDIOS_SIN_LISTA }}
          fecha="hoy"
          onSuccess={vi.fn()}
        />
      );

      expect(screen.getByText('Actualiza Ualdo para declarar este cierre.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Enviar cierre' })).toBeDisabled();

      // No pinta campos por grupo ni medios inventados
      expect(screen.queryByLabelText('tarjetas')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('transferencias')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Crédito')).not.toBeInTheDocument();
      expect(container.querySelectorAll('input')).toHaveLength(2);

      fireEvent.change(screen.getByLabelText(/Efectivo contado/i), { target: { value: '200.00' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enviar cierre' }));
      await waitFor(() => expect(submitSpy).not.toHaveBeenCalled());
    });

    it('toma el valor inicial de medio.declarado solo si el jefe ya declaró', () => {
      const conDeclarados = conMontos({
        efectivo: 185.0,
        tarjetas: 486.37,
        credito: 486.37,
        transferencias: 24.5,
        pichincha: 24.5,
        decoracion: 30.75,
        decoracion_efectivo: 30.75,
      });

      // declared_by vacío: lo que llega es el conteo del cajero, no lo del jefe
      const primero = render(
        <CashDeclarationForm
          declaration={{ ...mockBorradorDeclaration, medios: conDeclarados }}
          fecha="hoy"
          onSuccess={vi.fn()}
        />
      );

      expect(screen.getByLabelText(/Efectivo contado/i).value).toBe('');
      expect(screen.getByLabelText('Crédito').value).toBe('');
      expect(screen.getByLabelText('Pichincha').value).toBe('');
      expect(screen.getByLabelText('En efectivo').value).toBe('');
      expect(screen.getByLabelText('Propinas').value).toBe('');

      primero.unmount();

      // El jefe ya declaró: cada campo arranca con lo que él envió
      render(
        <CashDeclarationForm
          declaration={{ ...mockBorradorDeclaration, declared_by: 'Carlos', propinas: 15.0, medios: conDeclarados }}
          fecha="hoy"
          onSuccess={vi.fn()}
        />
      );

      expect(screen.getByLabelText(/Efectivo contado/i).value).toBe('185');
      expect(screen.getByLabelText('Crédito').value).toBe('486.37');
      expect(screen.getByLabelText('Diners').value).toBe('');
      expect(screen.getByLabelText('Pichincha').value).toBe('24.5');
      expect(screen.getByLabelText('En efectivo').value).toBe('30.75');
      expect(screen.getByLabelText('Por transferencia').value).toBe('');
      expect(screen.getByLabelText('Propinas').value).toBe('15');
    });
  });

  describe('CashDeclarationForm - conteo a ciegas (Brief 70p)', () => {
    it('no muestra lo esperado ni las diferencias aunque el motor viejo las envíe', () => {
      const conEsperado = conMontos({
        efectivo: 185.0,
        tarjetas: 486.37,
        credito: 486.37,
        transferencias: 24.5,
        pichincha: 24.5,
        decoracion: 30.75,
        decoracion_efectivo: 30.75,
      });

      const { container } = render(
        <CashDeclarationForm
          declaration={{ ...mockBorradorDeclaration, medios: conEsperado }}
          fecha="hoy"
          onSuccess={vi.fn()}
        />
      );

      // El borrador trae esperado (185.00 y 486.37); el jefe escribe encima de eso.
      const cashInput = screen.getByLabelText(/Efectivo contado/i);
      const creditInput = screen.getByLabelText('Crédito');
      fireEvent.change(cashInput, { target: { value: '190.00' } });
      fireEvent.change(creditInput, { target: { value: '480.37' } });

      expect(container.textContent).not.toMatch(/Esperado/i);
      expect(container.textContent).not.toMatch(/Dif/i);
      expect(container.textContent).not.toMatch(/Diferencia/i);
      expect(container.textContent).not.toMatch(/185/);
      expect(container.textContent).not.toMatch(/486/);
      expect(container.textContent).not.toMatch(/30\.75/);
      expect(cashInput.value).toBe('190.00');
      expect(creditInput.value).toBe('480.37');
    });

    it('deja el campo vacío si lo declarado llega del conteo del cajero', () => {
      const conConteoCajero = conMontos({ efectivo: 185.0, tarjetas: 486.37, credito: 486.37 });

      render(
        <CashDeclarationForm
          declaration={{ ...mockBorradorDeclaration, declared_by: null, medios: conConteoCajero }}
          fecha="hoy"
          onSuccess={vi.fn()}
        />
      );

      expect(screen.getByLabelText(/Efectivo contado/i).value).toBe('');
      expect(screen.getByLabelText('Crédito').value).toBe('');
      expect(screen.getByLabelText('Por transferencia').value).toBe('');
    });
  });

  describe('CashDeclarationForm - apartados del Libro (Brief 72p)', () => {
    it('muestra los apartados sin Pedidos Ya y la línea de ayuda, sin ningún monto', () => {
      const { container } = render(
        <CashDeclarationForm
          declaration={mockBorradorDeclaration}
          fecha="hoy"
          onSuccess={vi.fn()}
        />
      );

      expect(screen.getByLabelText(/Efectivo contado/i)).toBeInTheDocument();
      expect(screen.getByText('Tarjetas')).toBeInTheDocument();
      expect(screen.getByText('Transferencias')).toBeInTheDocument();
      expect(screen.getByText('Decoración')).toBeInTheDocument();
      expect(screen.getByLabelText('Propinas')).toBeInTheDocument();
      expect(screen.queryByText(/Pedidos Ya/i)).not.toBeInTheDocument();
      expect(screen.getByText(/^Escribe lo que contaste\./)).toBeInTheDocument();
      expect(container.textContent).not.toMatch(/USD/);
    });
  });

  describe('CashDeclarationForm - envío, recuento y causa', () => {
    it('flujo feliz: cuadra y se cierra con mensaje Cierre enviado. Cuadró.', async () => {
      const onSuccess = vi.fn();
      const submitSpy = vi.spyOn(cashCloseClient, 'submitDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: { estado: 'cerrado' } },
      });

      render(
        <CashDeclarationForm
          declaration={mockBorradorDeclaration}
          fecha="hoy"
          onSuccess={onSuccess}
        />
      );

      fireEvent.change(screen.getByLabelText(/Efectivo contado/i), { target: { value: '185.00' } });
      fireEvent.change(screen.getByLabelText('Crédito'), { target: { value: '486.37' } });
      fireEvent.change(screen.getByLabelText('Propinas'), { target: { value: '0' } });

      fireEvent.click(screen.getByRole('button', { name: 'Enviar cierre' }));

      await waitFor(() => {
        expect(submitSpy).toHaveBeenCalledWith('hoy', {
          efectivo_contado: '185.00',
          propinas: '0',
          medios: [
            { medio: 'credito', monto: '486.37' },
            { medio: 'debito', monto: '0.00' },
            { medio: 'diners', monto: '0.00' },
            { medio: 'pichincha', monto: '0.00' },
            { medio: 'de_una', monto: '0.00' },
            { medio: 'internacional', monto: '0.00' },
            { medio: 'decoracion_efectivo', monto: '0.00' },
            { medio: 'decoracion_tarjeta', monto: '0.00' },
            { medio: 'decoracion_transferencia', monto: '0.00' },
          ],
        });
        expect(onSuccess).toHaveBeenCalledWith('Cierre enviado. Cuadró.');
      });
    });

    it('recuento a ciegas: un 409 sin diferencia muestra el mensaje del motor y pide recontar', async () => {
      const submitSpy = vi.spyOn(cashCloseClient, 'submitDeclaration').mockResolvedValue({
        ok: false,
        status: 409,
        isRecount: true,
        recount: true,
        message: cashCloseClient.RECOUNT_MESSAGE,
        medio: 'efectivo',
      });

      render(
        <CashDeclarationForm
          declaration={mockBorradorDeclaration}
          fecha="hoy"
          onSuccess={vi.fn()}
        />
      );

      fireEvent.change(screen.getByLabelText(/Efectivo contado/i), { target: { value: '175.00' } });
      fireEvent.change(screen.getByLabelText('Propinas'), { target: { value: '0' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enviar cierre' }));

      await waitFor(() => {
        expect(submitSpy).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Lo que contaste no coincide con lo vendido en RunFood. '
          + 'Vuelve a contar todo (efectivo, vouchers y transferencias) y envía de nuevo.'
        );
      });

      // El aviso no revela montos y el botón pasa a Enviar recuento con el campo intacto
      expect(screen.getByRole('alert').textContent).not.toMatch(/\d/);
      expect(screen.getByLabelText(/Efectivo contado/i).value).toBe('175.00');
      expect(screen.getByRole('button', { name: 'Enviar recuento' })).toBeInTheDocument();
    });

    it('sigue la diferencia tras recuento: exige causa y explicación, enviando a revisión', async () => {
      const onSuccess = vi.fn();
      const submitSpy = vi.spyOn(cashCloseClient, 'submitDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: { estado: 'revision' } },
      });

      const declarationConRecuento = {
        ...mockBorradorDeclaration,
        recount_count: 1,
      };

      render(
        <CashDeclarationForm
          declaration={declarationConRecuento}
          fecha="hoy"
          onSuccess={onSuccess}
        />
      );

      // Como recount_count ya era >= 1, muestra el selector de causa
      expect(screen.getByText('El cierre quedará en revisión de administración')).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Efectivo contado/i), { target: { value: '175.00' } });
      fireEvent.change(screen.getByLabelText('Propinas'), { target: { value: '0' } });
      const selectCause = screen.getByLabelText(/Causa de la diferencia/i);
      const explanationInput = screen.getByLabelText(/Explicación/i);

      // Si elige 'otro' sin explicación, valida requerimiento
      fireEvent.change(selectCause, { target: { value: 'otro' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enviar con justificación' }));
      expect(screen.getByText('La explicación es obligatoria para esta causa.')).toBeInTheDocument();

      // Completar explicación válida
      fireEvent.change(explanationInput, { target: { value: 'Cliente salió sin pagar la cuenta 14.' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enviar con justificación' }));

      await waitFor(() => {
        expect(submitSpy).toHaveBeenCalledWith('hoy', {
          efectivo_contado: '175.00',
          propinas: '0',
          medios: [
            { medio: 'credito', monto: '0.00' },
            { medio: 'debito', monto: '0.00' },
            { medio: 'diners', monto: '0.00' },
            { medio: 'pichincha', monto: '0.00' },
            { medio: 'de_una', monto: '0.00' },
            { medio: 'internacional', monto: '0.00' },
            { medio: 'decoracion_efectivo', monto: '0.00' },
            { medio: 'decoracion_tarjeta', monto: '0.00' },
            { medio: 'decoracion_transferencia', monto: '0.00' },
          ],
          difference_cause: 'otro',
          difference_explanation: 'Cliente salió sin pagar la cuenta 14.',
        });
        expect(onSuccess).toHaveBeenCalledWith('Cierre en revisión.');
      });
    });
  });

  describe('Caja chica en CashDeclarationView (Brief 74p)', () => {
    it('con el cierre sin llegar (404) muestra el aviso de RunFood y el panel de caja chica con sus botones', async () => {
      asHead();

      vi.spyOn(cashCloseClient, 'getDeclaration').mockResolvedValue({
        ok: false,
        status: 404,
        notReady: true,
      });
      vi.spyOn(cashCloseClient, 'getPettyCashDay').mockResolvedValue({
        ok: true,
        status: 200,
        data: {
          fecha: '2026-12-15',
          configurado: true,
          saldoAnterior: 100,
          ingresos: 0,
          egresos: 15,
          saldo: 85,
          movimientos: [],
          mensaje: '',
        },
      });

      render(<CashDeclarationView />);

      expect(await screen.findByText(/La caja de este día todavía no llega de RunFood/i)).toBeInTheDocument();
      expect(await screen.findByText('Quedó de ayer')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Anotar reposición' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Anotar gasto' })).toBeInTheDocument();
    });

    it('con el cierre cerrado muestra el panel de caja chica sin botones y no duplica caja chica en salidas', async () => {
      asHead();

      vi.spyOn(cashCloseClient, 'getDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: {
          data: {
            ...mockCerradoDeclaration,
            salidas: [
              { id: 1, tipo: 'pago_efectivo', etiqueta: 'Gasto en efectivo', a_quien: 'Hielo', monto: 10, es_mio: true },
              { id: 2, tipo: 'gasto_caja_chica', etiqueta: 'Gasto de caja chica', a_quien: 'Gas', monto: 12, es_mio: true },
              { id: 3, tipo: 'caja_chica', etiqueta: 'Reposición de caja chica', a_quien: '', monto: 50, es_mio: false },
            ],
          },
        },
      });
      vi.spyOn(cashCloseClient, 'getPettyCashDay').mockResolvedValue({
        ok: true,
        status: 200,
        data: {
          fecha: '2026-12-15',
          configurado: true,
          saldoAnterior: 100,
          ingresos: 50,
          egresos: 12,
          saldo: 138,
          movimientos: [
            { id: 2, tipo: 'egreso', detalle: 'Gas', monto: 12, registrado_por: 'Daniel', hora: '14:05', es_mio: true },
          ],
          mensaje: '',
        },
      });

      render(<CashDeclarationView />);

      await waitFor(() => {
        expect(screen.getByText('Resumen declarado')).toBeInTheDocument();
      });

      expect(await screen.findByText('Quedó de ayer')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Anotar reposición' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Anotar gasto' })).toBeNull();

      // CashOutflowsSection mantiene Gasto en efectivo, pero no repite Gas ni Reposición de caja chica
      expect(screen.getByText('Gasto en efectivo')).toBeInTheDocument();
      expect(screen.queryByText('Gasto de caja chica')).toBeNull();
      expect(screen.queryByText('Reposición de caja chica')).toBeNull();
    });
  });

  describe('Declarar antes de RunFood (Brief 75p)', () => {
    it('sin RunFood muestra el formulario con aviso, envía y permite corregir el conteo', async () => {
      asHead();

      const waitingEmpty = {
        ...mockBorradorDeclaration,
        runfood_recibido: false,
        declared_by: null,
        propinas: null,
        medios: MEDIOS_CIEGOS,
      };
      const waitingDeclared = {
        ...mockBorradorDeclaration,
        runfood_recibido: false,
        declared_by: 'Daniel',
        propinas: 5,
        medios: [
          { medio: 'efectivo', etiqueta: 'efectivo', esperado: null, declarado: 185, diferencia: null, medios: [{ medio: 'efectivo', etiqueta: 'Efectivo', declarado: 185 }] },
          { medio: 'tarjetas', etiqueta: 'tarjetas', esperado: null, declarado: 486.37, diferencia: null, medios: [{ medio: 'credito', etiqueta: 'Crédito', declarado: 486.37 }, { medio: 'debito', etiqueta: 'Débito', declarado: 0 }, { medio: 'diners', etiqueta: 'Diners', declarado: 0 }] },
          { medio: 'transferencias', etiqueta: 'transferencias', esperado: null, declarado: 0, diferencia: null, medios: [{ medio: 'pichincha', etiqueta: 'Pichincha', declarado: 0 }, { medio: 'de_una', etiqueta: 'De Una', declarado: 0 }, { medio: 'internacional', etiqueta: 'Internacional', declarado: 0 }] },
          { medio: 'decoracion', etiqueta: 'decoración', esperado: null, declarado: 0, diferencia: null, medios: [{ medio: 'decoracion_efectivo', etiqueta: 'En efectivo', declarado: 0 }, { medio: 'decoracion_tarjeta', etiqueta: 'Con tarjeta', declarado: 0 }, { medio: 'decoracion_transferencia', etiqueta: 'Por transferencia', declarado: 0 }] },
        ],
      };

      vi.spyOn(cashCloseClient, 'getDeclaration')
        .mockResolvedValueOnce({ ok: true, status: 200, data: { data: waitingEmpty } })
        .mockResolvedValueOnce({ ok: true, status: 200, data: { data: waitingDeclared } });

      vi.spyOn(cashCloseClient, 'submitDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        waitingRunfood: true,
        statusText: 'esperando_runfood',
        message: 'Guardé tu conteo. Ualdo lo compara cuando llegue el cierre de RunFood.',
        data: { status: 'esperando_runfood', data: waitingDeclared },
      });

      render(<CashDeclarationView />);

      expect(await screen.findByText(/RunFood todavía no cierra la caja\. Puedes declarar ahora/i)).toBeInTheDocument();
      expect(screen.getByText('Esperando a RunFood')).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Efectivo contado/i), { target: { value: '185.00' } });
      fireEvent.change(screen.getByLabelText('Crédito'), { target: { value: '486.37' } });
      fireEvent.change(screen.getByLabelText('Propinas'), { target: { value: '5.00' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enviar cierre' }));

      expect(await screen.findByText('Guardé tu conteo. Ualdo lo compara cuando llegue el cierre de RunFood.')).toBeInTheDocument();
      expect(screen.getByText('Ya enviaste tu conteo. Ualdo lo compara cuando llegue el cierre de RunFood.')).toBeInTheDocument();

      const corregirBtn = screen.getByRole('button', { name: 'Corregir conteo' });
      fireEvent.click(corregirBtn);

      expect(await screen.findByLabelText(/Efectivo contado/i)).toHaveValue('185');
      expect(screen.getByLabelText('Crédito')).toHaveValue('486.37');
      expect(screen.getByLabelText('Propinas')).toHaveValue('5');
    });
  });
});
