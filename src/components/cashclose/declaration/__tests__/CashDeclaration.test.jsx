import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CashDeclarationView from '../CashDeclarationView';
import CashDeclarationForm from '../CashDeclarationForm';
import * as apiClient from '../../../../services/apiClient';
import * as cashCloseClient from '../../../../services/cashCloseClient';
import { ABILITIES } from '../../../../services/permissions';

describe('CashDeclarationView & CashDeclarationForm (Brief 35p)', () => {
  const mockBorradorDeclaration = {
    fecha: '2026-11-02',
    estado: 'borrador',
    head_declaration: true,
    recount_count: 0,
    declared_by: null,
    medios: [
      { medio: 'efectivo', etiqueta: 'Efectivo', esperado: 185.0, declarado: null, diferencia: null },
      { medio: 'credito', etiqueta: 'Tarjeta de crédito', esperado: 486.37, declarado: null, diferencia: null },
    ],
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
    medios: [
      { medio: 'efectivo', etiqueta: 'Efectivo', esperado: 185.0, declarado: 185.0, diferencia: 0 },
      { medio: 'credito', etiqueta: 'Tarjeta de crédito', esperado: 486.37, declarado: 486.37, diferencia: 0 },
    ],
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
      vi.spyOn(apiClient, 'getStoredUser').mockReturnValue({
        id: 15,
        capabilities: { abilities: [ABILITIES.CASH_REGISTER] },
      });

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
    const asHead = () => vi.spyOn(apiClient, 'getStoredUser').mockReturnValue({
      id: 15,
      capabilities: { abilities: [ABILITIES.CASH_REGISTER] },
    });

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

  describe('Selector de fecha y vistas cerrada / revisión', () => {
    it('alterna entre Hoy y Ayer consultando getDeclaration', async () => {
      vi.spyOn(apiClient, 'getStoredUser').mockReturnValue({
        id: 15,
        capabilities: { abilities: [ABILITIES.CASH_REGISTER] },
      });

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
      vi.spyOn(apiClient, 'getStoredUser').mockReturnValue({
        id: 15,
        capabilities: { abilities: [ABILITIES.CASH_REGISTER] },
      });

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
      vi.spyOn(apiClient, 'getStoredUser').mockReturnValue({
        id: 15,
        capabilities: { abilities: [ABILITIES.CASH_REGISTER] },
      });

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

    it('omite Esp en el medio cuyo esperado llega en null', async () => {
      vi.spyOn(apiClient, 'getStoredUser').mockReturnValue({
        id: 15,
        capabilities: { abilities: [ABILITIES.CASH_REGISTER] },
      });

      vi.spyOn(cashCloseClient, 'getDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: {
          data: {
            ...mockCerradoDeclaration,
            medios: [
              { medio: 'efectivo', etiqueta: 'Efectivo', esperado: null, declarado: 185.0, diferencia: null },
              { medio: 'credito', etiqueta: 'Tarjeta de crédito', esperado: 486.37, declarado: 486.37, diferencia: 0 },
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

  describe('CashDeclarationForm - conteo a ciegas (Brief 70p)', () => {
    it('no muestra lo esperado ni las diferencias aunque el motor viejo las envíe', () => {
      const { container } = render(
        <CashDeclarationForm
          declaration={mockBorradorDeclaration}
          fecha="hoy"
          onSuccess={vi.fn()}
        />
      );

      // El borrador trae esperado (185.00 y 486.37); el jefe escribe encima de eso.
      const cashInput = screen.getByLabelText(/Efectivo contado/i);
      const cardInput = screen.getByLabelText(/Tarjeta de crédito/i);
      fireEvent.change(cashInput, { target: { value: '190.00' } });
      fireEvent.change(cardInput, { target: { value: '480.37' } });

      expect(container.textContent).not.toMatch(/Esperado/i);
      expect(container.textContent).not.toMatch(/Dif/i);
      expect(container.textContent).not.toMatch(/Diferencia/i);
      expect(container.textContent).not.toMatch(/185/);
      expect(container.textContent).not.toMatch(/486/);
      expect(cashInput.value).toBe('190.00');
      expect(cardInput.value).toBe('480.37');
    });

    it('deja el campo vacío si lo declarado llega del conteo del cajero', () => {
      const borradorConConteoCajero = {
        ...mockBorradorDeclaration,
        declared_by: null,
        medios: [
          { medio: 'efectivo', etiqueta: 'Efectivo', esperado: 185.0, declarado: 185.0, diferencia: 0 },
          { medio: 'credito', etiqueta: 'Tarjeta de crédito', esperado: 486.37, declarado: 486.37, diferencia: 0 },
        ],
      };

      render(
        <CashDeclarationForm
          declaration={borradorConConteoCajero}
          fecha="hoy"
          onSuccess={vi.fn()}
        />
      );

      expect(screen.getByLabelText(/Efectivo contado/i).value).toBe('');
      expect(screen.getByLabelText(/Tarjeta de crédito/i).value).toBe('');
    });
  });

  describe('CashDeclarationForm - payload nuevo del motor (a_ciegas)', () => {
    const mockCiegasDeclaration = {
      fecha: '2026-11-02',
      estado: 'borrador',
      head_declaration: true,
      a_ciegas: true,
      recount_count: 0,
      declared_by: null,
      propinas: null,
      total_vendido: null,
      medios: [
        { medio: 'efectivo', etiqueta: 'efectivo', esperado: null, declarado: null, diferencia: null },
        { medio: 'tarjetas', etiqueta: 'tarjetas', esperado: null, declarado: null, diferencia: null },
        { medio: 'transferencias', etiqueta: 'transferencias', esperado: null, declarado: null, diferencia: null },
        { medio: 'decoracion', etiqueta: 'decoración', esperado: null, declarado: null, diferencia: null },
      ],
    };

    it('muestra los cinco apartados sin Pedidos Ya y la línea de ayuda, sin ningún monto', () => {
      const { container } = render(
        <CashDeclarationForm
          declaration={mockCiegasDeclaration}
          fecha="hoy"
          onSuccess={vi.fn()}
        />
      );

      expect(screen.getByLabelText(/Efectivo contado/i)).toBeInTheDocument();
      expect(screen.getByLabelText('tarjetas')).toBeInTheDocument();
      expect(screen.getByLabelText('transferencias')).toBeInTheDocument();
      expect(screen.getByLabelText('Decoración')).toBeInTheDocument();
      expect(screen.getByLabelText('Propinas')).toBeInTheDocument();
      expect(screen.queryByText(/Pedidos Ya/i)).not.toBeInTheDocument();
      expect(screen.getByText(/^Escribe lo que contaste\./)).toBeInTheDocument();
      expect(container.textContent).not.toMatch(/USD/);
    });

    it('envía los grupos más propinas y completa con 0 los medios que se dejan vacíos', async () => {
      const submitSpy = vi.spyOn(cashCloseClient, 'submitDeclaration').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: { estado: 'cerrado' } },
      });

      render(
        <CashDeclarationForm
          declaration={mockCiegasDeclaration}
          fecha="hoy"
          onSuccess={vi.fn()}
        />
      );

      fireEvent.change(screen.getByLabelText(/Efectivo contado/i), { target: { value: '200.00' } });
      fireEvent.change(screen.getByLabelText('tarjetas'), { target: { value: '486.37' } });
      fireEvent.change(screen.getByLabelText('Propinas'), { target: { value: '18.50' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enviar cierre' }));

      await waitFor(() => {
        expect(submitSpy).toHaveBeenCalledWith('hoy', {
          efectivo_contado: '200.00',
          propinas: '18.50',
          medios: [
            { medio: 'tarjetas', monto: '486.37' },
            { medio: 'transferencias', monto: '0.00' },
            { medio: 'decoracion', monto: '0.00' },
          ],
        });
      });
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
      fireEvent.change(screen.getByLabelText(/Tarjeta de crédito/i), { target: { value: '486.37' } });
      fireEvent.change(screen.getByLabelText('Propinas'), { target: { value: '0' } });

      fireEvent.click(screen.getByRole('button', { name: 'Enviar cierre' }));

      await waitFor(() => {
        expect(submitSpy).toHaveBeenCalledWith('hoy', {
          efectivo_contado: '185.00',
          propinas: '0',
          medios: [{ medio: 'credito', monto: '486.37' }],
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
          medios: [{ medio: 'credito', monto: '0.00' }],
          difference_cause: 'otro',
          difference_explanation: 'Cliente salió sin pagar la cuenta 14.',
        });
        expect(onSuccess).toHaveBeenCalledWith('Cierre en revisión.');
      });
    });
  });
});
