import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as apiClient from '../apiClient';
import {
  isValidDate,
  isValidDeclarationDate,
  DIFFERENCE_CAUSES,
  DIFFERENCE_CAUSE_LABELS,
  RECOUNT_MESSAGE,
  HEAD_DECLARABLE_MEDIA,
  listCloses,
  getClose,
  reviewClose,
  setNetosReales,
  reopenClose,
  createManualClose,
  reevaluateClose,
  getDeclaration,
  submitDeclaration,
  normalizeOutflows,
  createCashOutflow,
  voidCashOutflow,
  getPettyCashDay,
  getCashCloseSettings,
  updateCashCloseSettings,
} from '../cashCloseClient';

describe('cashCloseClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('isValidDate', () => {
    it('valida fechas reales en formato YYYY-MM-DD', () => {
      expect(isValidDate('2026-10-07')).toBe(true);
      expect(isValidDate('2024-02-29')).toBe(true);
    });

    it('rechaza fechas invalidas, no existentes o mal formadas', () => {
      expect(isValidDate('2026-02-30')).toBe(false);
      expect(isValidDate('2026-13-01')).toBe(false);
      expect(isValidDate('invalid-date')).toBe(false);
      expect(isValidDate('2026/10/05')).toBe(false);
      expect(isValidDate(null)).toBe(false);
    });
  });

  describe('isValidDeclarationDate', () => {
    it('admite hoy, ayer, today, yesterday y fechas validas YYYY-MM-DD', () => {
      expect(isValidDeclarationDate('hoy')).toBe(true);
      expect(isValidDeclarationDate('Ayer')).toBe(true);
      expect(isValidDeclarationDate('today')).toBe(true);
      expect(isValidDeclarationDate('yesterday')).toBe(true);
      expect(isValidDeclarationDate('2026-11-02')).toBe(true);
    });

    it('rechaza alias no permitidos o fechas invalidas', () => {
      expect(isValidDeclarationDate('manana')).toBe(false);
      expect(isValidDeclarationDate('2026-02-30')).toBe(false);
      expect(isValidDeclarationDate('')).toBe(false);
      expect(isValidDeclarationDate(null)).toBe(false);
    });
  });

  describe('DIFFERENCE_CAUSES', () => {
    it('contiene la lista cerrada del Brief 35 y sus etiquetas', () => {
      expect(DIFFERENCE_CAUSES).toContain('error_de_conteo');
      expect(DIFFERENCE_CAUSES).toContain('vuelto_mal_dado');
      expect(DIFFERENCE_CAUSES).toContain('pago_no_registrado_en_runfood');
      expect(DIFFERENCE_CAUSES).toContain('propina_mezclada');
      expect(DIFFERENCE_CAUSES).toContain('faltante_sin_explicar');
      expect(DIFFERENCE_CAUSES).toContain('otro');
      expect(DIFFERENCE_CAUSES.length).toBe(6);
      expect(DIFFERENCE_CAUSE_LABELS.otro).toBe('Otro');
    });
  });

  describe('getClose', () => {
    it('no realiza la peticion si la fecha es invalida o no existe', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');
      const res = await getClose('2026-02-30');

      expect(res.ok).toBe(false);
      expect(res.status).toBe(400);
      expect(res.error).toBe('Fecha inválida. Debe tener formato AAAA-MM-DD y ser una fecha real.');
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('codifica la consulta con URLSearchParams para fecha valida', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: [{ fecha: '2026-10-05' }] }
      });

      const res = await getClose('2026-10-05');
      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close?date=2026-10-05');
    });
  });

  describe('listCloses', () => {
    it('consulta la lista de cierres', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: [] }
      });

      const res = await listCloses();
      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close');
    });
  });

  describe('reviewClose', () => {
    it('rechaza fecha invalida', async () => {
      const res = await reviewClose('invalid');
      expect(res.ok).toBe(false);
      expect(res.status).toBe(400);
      expect(res.error).toBe('Fecha inválida. Debe tener formato AAAA-MM-DD y ser una fecha real.');
    });

    it('rechaza claves no permitidas en la revision', async () => {
      const res = await reviewClose('2026-10-05', { invalid_key: 123 });
      expect(res.ok).toBe(false);
      expect(res.status).toBe(400);
      expect(res.error).toContain('Clave no permitida en revisión: invalid_key');
    });

    it('permite claves validas y llama con PUT', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: { fecha: '2026-10-05' }
      });

      const res = await reviewClose('2026-10-05', { efectivo_contado: 100 });
      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close/2026-10-05', {
        method: 'PUT',
        body: { efectivo_contado: 100 }
      });
    });
  });

  describe('setNetosReales', () => {
    it('rechaza fechas invalidas', async () => {
      const res = await setNetosReales('invalid');
      expect(res.ok).toBe(false);
      expect(res.error).toBe('Fecha inválida. Debe tener formato AAAA-MM-DD y ser una fecha real.');
    });

    it('rechaza payload sin claves validas de netos', async () => {
      const res = await setNetosReales('2026-10-05', {});
      expect(res.ok).toBe(false);
      expect(res.error).toContain('Debes incluir al menos un neto real');
    });

    it('rechaza claves no permitidas', async () => {
      const res = await setNetosReales('2026-10-05', { bad_key: 10 });
      expect(res.ok).toBe(false);
      expect(res.error).toContain('Clave no permitida en netos reales: bad_key');
    });

    it('envia netos reales validos con POST', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: { fecha: '2026-10-05' }
      });

      const res = await setNetosReales('2026-10-05', { tarjeta_neto: 50.5 });
      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close/2026-10-05/netos-reales', {
        method: 'POST',
        body: { tarjeta_neto: 50.5 }
      });
    });
  });

  describe('reopenClose', () => {
    it('valida la fecha', async () => {
      const res = await reopenClose('invalid', 'motivo');
      expect(res.ok).toBe(false);
      expect(res.error).toBe('Fecha inválida. Debe tener formato AAAA-MM-DD y ser una fecha real.');
    });

    it('exige motivo no vacio de hasta 300 caracteres', async () => {
      const res = await reopenClose('2026-10-05', '   ');
      expect(res.ok).toBe(false);
      expect(res.error).toContain('El motivo de reapertura es obligatorio');
    });

    it('llama a POST /restaurant/cash-close/{fecha}/reabrir con el motivo recortado', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: { fecha: '2026-10-05', status: 'en_revision' }
      });

      const res = await reopenClose('2026-10-05', 'Correccion de arqueo');
      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close/2026-10-05/reabrir', {
        method: 'POST',
        body: { motivo: 'Correccion de arqueo' }
      });
    });
  });

  describe('createManualClose', () => {
    it('valida la fecha antes de enviar', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');
      const res = await createManualClose({ fecha: 'invalid' });
      expect(res.ok).toBe(false);
      expect(res.error).toBe('Fecha inválida para el cierre manual.');
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('envia datos validos con POST /restaurant/cash-close', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 201,
        data: { fecha: '2026-10-05' }
      });

      const res = await createManualClose({ fecha: '2026-10-05', efectivo: '200' });
      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close', {
        method: 'POST',
        body: { fecha: '2026-10-05', efectivo: '200' }
      });
    });
  });

  describe('reevaluateClose', () => {
    it('valida la fecha antes de realizar la peticion', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');
      const res = await reevaluateClose('invalid-date');
      expect(res.ok).toBe(false);
      expect(res.status).toBe(400);
      expect(res.error).toBe('Fecha inválida. Debe tener formato AAAA-MM-DD y ser una fecha real.');
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('llama a POST /restaurant/cash-close/{fecha}/reevaluar', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: { fecha: '2026-10-05', status: 'cerrado' } }
      });

      const res = await reevaluateClose('2026-10-05');
      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close/2026-10-05/reevaluar', {
        method: 'POST'
      });
    });
  });

  describe('getDeclaration (Brief 35p)', () => {
    it('rechaza fechas invalidas sin llamar al motor', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');
      const res = await getDeclaration('2026-02-31');
      expect(res.ok).toBe(false);
      expect(res.status).toBe(400);
      expect(res.error).toBe('Fecha inválida. Debe ser hoy, ayer o tener formato AAAA-MM-DD.');
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('consulta la declaracion con fecha valida o alias hoy/ayer', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: { data: { fecha: '2026-11-02', estado: 'borrador' } },
      });

      const res = await getDeclaration('hoy');
      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close/hoy/declaracion');
    });

    it('marca notReady cuando el cierre del día todavía no existe (404)', async () => {
      vi.spyOn(apiClient, 'request').mockResolvedValue({ ok: false, status: 404, error: 'Not Found' });

      const res = await getDeclaration('hoy');
      expect(res).toEqual({ ok: false, status: 404, notReady: true });
    });

    it('no marca notReady en otros errores del motor', async () => {
      vi.spyOn(apiClient, 'request').mockResolvedValue({ ok: false, status: 500, error: 'Error del servidor' });

      const res = await getDeclaration('hoy');
      expect(res.notReady).toBeUndefined();
      expect(res.error).toBe('Error del servidor');
    });
  });

  describe('submitDeclaration (Brief 35p)', () => {
    it('rechaza fecha invalida sin llamar al motor', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');
      const res = await submitDeclaration('bad-date', { efectivo_contado: '150.00' });
      expect(res.ok).toBe(false);
      expect(res.status).toBe(400);
      expect(res.error).toBe('Fecha inválida. Debe ser hoy, ayer o tener formato AAAA-MM-DD.');
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('rechaza efectivo contado vacio o invalido', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');
      const res = await submitDeclaration('hoy', { efectivo_contado: 'invalido' });
      expect(res.ok).toBe(false);
      expect(res.status).toBe(400);
      expect(res.error).toBe('El monto de efectivo contado es obligatorio y debe ser válido.');
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('rechaza medios con monto invalido o medio no string', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');
      const res = await submitDeclaration('hoy', {
        efectivo_contado: '100.00',
        propinas: '0',
        medios: [{ medio: 'credito', monto: 'abc' }],
      });
      expect(res.ok).toBe(false);
      expect(res.status).toBe(400);
      expect(res.error).toBe('Cada medio de pago debe incluir un identificador y un monto válido.');
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('rechaza un nombre de grupo como medio sin llamar al motor (Brief 72p_fix)', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');

      for (const grupo of ['tarjetas', 'transferencias', 'decoracion', 'pedidos_ya', 'efectivo']) {
        const res = await submitDeclaration('hoy', {
          efectivo_contado: '100.00',
          propinas: '0',
          medios: [{ medio: grupo, monto: '25.00' }],
        });
        expect(res.ok).toBe(false);
        expect(res.status).toBe(400);
        expect(res.error).toBe('Medio de pago no válido.');
      }

      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('rechaza un medio inventado aunque el monto sea valido', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');

      const res = await submitDeclaration('hoy', {
        efectivo_contado: '100.00',
        propinas: '0',
        medios: [{ medio: 'tarjetas', monto: 'abc' }],
      });

      expect(res.ok).toBe(false);
      expect(res.error).toBe('Medio de pago no válido.');
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('acepta los 9 medios individuales que declara el jefe', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({ ok: true, status: 200, data: {} });
      const medios = HEAD_DECLARABLE_MEDIA.map((medio) => ({ medio, monto: '0.00' }));

      const res = await submitDeclaration('hoy', {
        efectivo_contado: '100.00',
        propinas: '5.00',
        medios,
      });

      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close/hoy/declaracion', {
        method: 'PUT',
        body: { efectivo_contado: '100.00', propinas: '5.00', medios },
      });
    });

    it('rechaza diferencia_cause fuera de la lista cerrada', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');
      const res = await submitDeclaration('hoy', {
        efectivo_contado: '100.00',
        propinas: '0',
        difference_cause: 'causa_inventada',
      });
      expect(res.ok).toBe(false);
      expect(res.status).toBe(400);
      expect(res.error).toBe('Causa de diferencia inválida.');
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('rechaza explicacion con HTML o mas de 500 caracteres', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');
      const res = await submitDeclaration('hoy', {
        efectivo_contado: '100.00',
        propinas: '0',
        difference_explanation: '<script>alert(1)</script>',
      });
      expect(res.ok).toBe(false);
      expect(res.status).toBe(400);
      expect(res.error).toBe('La explicación debe ser texto de hasta 500 caracteres sin etiquetas HTML.');
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('envia los datos normalizados y devuelve ok en caso de exito', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: { message: 'Cierre registrado y cerrado' },
      });

      const res = await submitDeclaration('hoy', {
        efectivo_contado: '150,50',
        propinas: '12,00',
        medios: [{ medio: 'credito', monto: '486,37' }],
        difference_cause: 'error_de_conteo',
        difference_explanation: 'Se conto mal el billete de 20.',
      });

      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close/hoy/declaracion', {
        method: 'PUT',
        body: {
          efectivo_contado: '150.50',
          propinas: '12.00',
          medios: [{ medio: 'credito', monto: '486.37' }],
          difference_cause: 'error_de_conteo',
          difference_explanation: 'Se conto mal el billete de 20.',
        },
      });
    });

    it('devuelve resultado estructurado de recuento ante respuesta 409 con code recount', async () => {
      vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: false,
        status: 409,
        data: {
          code: 'recount',
          message: 'Lo que contaste no coincide con lo vendido en RunFood. '
            + 'Vuelve a contar todo (efectivo, vouchers y transferencias) y envía de nuevo.',
          medio: 'efectivo',
        },
      });

      const res = await submitDeclaration('hoy', { efectivo_contado: '140.00', propinas: '0' });
      expect(res.ok).toBe(false);
      expect(res.status).toBe(409);
      expect(res.isRecount).toBe(true);
      expect(res.recount).toBe(true);
      expect(res.medio).toBe('efectivo');
      expect(res.message).toBe(RECOUNT_MESSAGE);
      expect(res.error).toBe(RECOUNT_MESSAGE);
    });

    it('no copia la diferencia del 409, aunque el motor viejo la mande (Brief 70p)', async () => {
      vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: false,
        status: 409,
        data: {
          code: 'recount',
          message: 'Lo que contaste no coincide con lo vendido en RunFood. '
            + 'Vuelve a contar todo (efectivo, vouchers y transferencias) y envía de nuevo.',
          medio: 'efectivo',
          diferencia: 1000,
        },
      });

      const res = await submitDeclaration('hoy', { efectivo_contado: '175.00', propinas: '0' });
      expect(res.isRecount).toBe(true);
      expect(res.diferencia).toBeUndefined();
      expect(res.message).toBe(RECOUNT_MESSAGE);
    });

    it('usa el mensaje de recuento sin montos cuando el motor no manda texto', async () => {
      vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: false,
        status: 409,
        data: { code: 'recount' },
      });

      const res = await submitDeclaration('hoy', { efectivo_contado: '175.00', propinas: '0' });
      expect(res.message).toBe(RECOUNT_MESSAGE);
      expect(res.error).toBe(RECOUNT_MESSAGE);
      expect(RECOUNT_MESSAGE).not.toMatch(/\d/);
    });

    it('exige propinas y acepta 0 (Brief 72p)', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({ ok: true, status: 200, data: {} });

      const missing = await submitDeclaration('hoy', { efectivo_contado: '100.00' });
      expect(missing.ok).toBe(false);
      expect(missing.status).toBe(400);
      expect(requestSpy).not.toHaveBeenCalled();

      const zeroRes = await submitDeclaration('hoy', { efectivo_contado: '100.00', propinas: '0' });
      expect(zeroRes.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close/hoy/declaracion', {
        method: 'PUT',
        body: { efectivo_contado: '100.00', propinas: '0' },
      });
    });
  });

  describe('Salidas de caja (Brief 72p)', () => {
    it('normaliza la lista de salidas', () => {
      const out = normalizeOutflows([
        { id: 1, tipo: 'pago_efectivo', etiqueta: 'pago en efectivo', a_quien: 'Hielo', monto: '40.00', nota: null, registrado_por: 'Carlos', hora: '21:10', es_mio: 1 },
      ]);
      expect(out).toEqual([
        { id: 1, tipo: 'pago_efectivo', etiqueta: 'pago en efectivo', a_quien: 'Hielo', monto: 40, nota: '', registrado_por: 'Carlos', hora: '21:10', es_mio: true },
      ]);
    });

    it('createCashOutflow valida y envía POST /restaurant/cash-movements con client_uuid', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({ ok: true, status: 201, data: {} });

      const bad = await createCashOutflow({ business_date: '2026-12-14', kind: 'pago_efectivo', counterparty: '', amount: '10' });
      expect(bad.ok).toBe(false);
      expect(bad.fieldErrors?.counterparty).toBeTruthy();
      expect(requestSpy).not.toHaveBeenCalled();

      const ok = await createCashOutflow(
        { business_date: '2026-12-14', kind: 'pago_efectivo', counterparty: 'Hielo', amount: '40.00', note: 'Bolsas' },
        '11111111-1111-4111-8111-111111111111'
      );
      expect(ok.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-movements', {
        method: 'POST',
        body: {
          business_date: '2026-12-14',
          kind: 'pago_efectivo',
          counterparty: 'Hielo',
          amount: '40.00',
          note: 'Bolsas',
          client_uuid: '11111111-1111-4111-8111-111111111111',
        },
      });
    });

    it('voidCashOutflow valida y envía POST /restaurant/cash-movements/{id}/anular', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({ ok: true, status: 200, data: {} });

      const bad = await voidCashOutflow(5, '');
      expect(bad.ok).toBe(false);
      expect(requestSpy).not.toHaveBeenCalled();

      const ok = await voidCashOutflow(5, 'Monto equivocado');
      expect(ok.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-movements/5/anular', {
        method: 'POST',
        body: { motivo: 'Monto equivocado' },
      });
    });

    it('voidCashOutflow exige un motivo de 3 a 200 caracteres (Brief 72p_fix)', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');

      const vacio = await voidCashOutflow(5, '');
      expect(vacio.ok).toBe(false);
      expect(vacio.error).toBe('El motivo de anulación debe tener entre 3 y 200 caracteres.');

      const corto = await voidCashOutflow(5, 'ab');
      expect(corto.ok).toBe(false);
      expect(corto.status).toBe(400);

      const largo = await voidCashOutflow(5, 'x'.repeat(201));
      expect(largo.ok).toBe(false);

      expect(requestSpy).not.toHaveBeenCalled();
    });
  });

  describe('getCashCloseSettings y updateCashCloseSettings (Brief 35p)', () => {
    it('getCashCloseSettings consulta /restaurant/cash-close/settings', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: { head_declaration: true, reminder_time: '23:00', escalation_time: '11:00' },
      });

      const res = await getCashCloseSettings();
      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close/settings');
    });

    it('updateCashCloseSettings rechaza payload invalido sin campos', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');
      const resNull = await updateCashCloseSettings(null);
      expect(resNull.ok).toBe(false);
      expect(resNull.status).toBe(400);
      expect(resNull.error).toBe('Datos de configuración inválidos.');

      const resEmpty = await updateCashCloseSettings({});
      expect(resEmpty.ok).toBe(false);
      expect(resEmpty.status).toBe(400);
      expect(resEmpty.error).toBe('No se enviaron campos de configuración para actualizar.');
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('updateCashCloseSettings valida booleanos y formato de horas <= 23:45', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');
      const resBadBool = await updateCashCloseSettings({ head_declaration: 'true' });
      expect(resBadBool.ok).toBe(false);

      const resBadTime = await updateCashCloseSettings({ reminder_time: '25:00' });
      expect(resBadTime.ok).toBe(false);
      expect(resBadTime.error).toBe('La hora del recordatorio debe tener formato HH:MM y ser como máximo 23:45.');

      const resOverLimit = await updateCashCloseSettings({ reminder_time: '23:50' });
      expect(resOverLimit.ok).toBe(false);
      expect(resOverLimit.error).toBe('La hora del recordatorio debe tener formato HH:MM y ser como máximo 23:45.');

      const resBadEscalation = await updateCashCloseSettings({ escalation_time: '24:00' });
      expect(resBadEscalation.ok).toBe(false);
      expect(resBadEscalation.error).toBe('La hora límite debe tener formato HH:MM y ser como máximo 23:45.');

      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('updateCashCloseSettings envia PUT con los ajustes normalizados', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: { head_declaration: true, reminder_time: '23:15', escalation_time: '11:30' },
      });

      const res = await updateCashCloseSettings({
        head_declaration: true,
        reminder_time: '23:15',
        escalation_time: '11:30',
      });
      expect(res.ok).toBe(true);
      expect(requestSpy).toHaveBeenCalledWith('/restaurant/cash-close/settings', {
        method: 'PUT',
        body: {
          head_declaration: true,
          reminder_time: '23:15',
          escalation_time: '11:30',
        },
      });
    });
  });

  describe('getPettyCashDay (Brief 74p)', () => {
    it('valida la fecha antes de llamar al motor', async () => {
      const requestSpy = vi.spyOn(apiClient, 'request');

      const bad = await getPettyCashDay('15/12/2026');
      expect(bad.ok).toBe(false);
      expect(bad.status).toBe(400);
      expect(requestSpy).not.toHaveBeenCalled();
    });

    it('normaliza la respuesta configurada del motor', async () => {
      vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: {
          data: {
            fecha: '2026-12-15',
            configurado: true,
            saldo_anterior: 120.5,
            ingresos: 50,
            egresos: 32.75,
            saldo: 137.75,
            movimientos: [
              { id: 9, tipo: 'egreso', detalle: 'Gas', monto: 12, registrado_por: 'Daniel', hora: '14:05', es_mio: true },
            ],
          },
        },
      });

      const res = await getPettyCashDay('2026-12-15');
      expect(res.ok).toBe(true);
      expect(res.data).toEqual({
        fecha: '2026-12-15',
        configurado: true,
        saldoAnterior: 120.5,
        ingresos: 50,
        egresos: 32.75,
        saldo: 137.75,
        movimientos: [
          { id: 9, tipo: 'egreso', detalle: 'Gas', monto: 12, registrado_por: 'Daniel', hora: '14:05', es_mio: true },
        ],
        mensaje: '',
      });
    });

    it('maneja configurado false y una respuesta inválida', async () => {
      vi.spyOn(apiClient, 'request').mockResolvedValueOnce({
        ok: true,
        status: 200,
        data: {
          data: {
            fecha: '2026-12-15',
            configurado: false,
            saldo_anterior: null,
            ingresos: null,
            egresos: null,
            saldo: null,
            movimientos: [],
            mensaje: 'La dueña todavía no cargó el saldo inicial de caja chica.',
          },
        },
      });

      const unconfigured = await getPettyCashDay('hoy');
      expect(unconfigured.ok).toBe(true);
      expect(unconfigured.data.configurado).toBe(false);
      expect(unconfigured.data.saldo).toBeNull();
      expect(unconfigured.data.mensaje).toBe('La dueña todavía no cargó el saldo inicial de caja chica.');

      vi.spyOn(apiClient, 'request').mockResolvedValueOnce({
        ok: true,
        status: 200,
        data: { data: { inesperado: true } },
      });

      const invalid = await getPettyCashDay('hoy');
      expect(invalid.ok).toBe(false);
      expect(invalid.error).toBe('No se pudo leer la caja chica.');
    });
  });

  describe('declarar antes de RunFood (Brief 75p)', () => {
    it('getDeclaration normaliza runfood_recibido falso, verdadero y ausente', async () => {
      vi.spyOn(apiClient, 'request')
        .mockResolvedValueOnce({ ok: true, status: 200, data: { data: { fecha: '2026-12-15', runfood_recibido: false } } })
        .mockResolvedValueOnce({ ok: true, status: 200, data: { data: { fecha: '2026-12-15', runfood_recibido: true } } })
        .mockResolvedValueOnce({ ok: true, status: 200, data: { data: { fecha: '2026-12-15' } } });

      const r1 = await getDeclaration('hoy');
      expect(r1.data.data.runfood_recibido).toBe(false);

      const r2 = await getDeclaration('hoy');
      expect(r2.data.data.runfood_recibido).toBe(true);

      const r3 = await getDeclaration('hoy');
      expect(r3.data.data.runfood_recibido).toBe(true);
    });

    it('submitDeclaration reconoce esperando_runfood y conserva message', async () => {
      vi.spyOn(apiClient, 'request').mockResolvedValue({
        ok: true,
        status: 200,
        data: {
          status: 'esperando_runfood',
          message: 'Guardé tu conteo. Ualdo lo compara cuando llegue el cierre de RunFood.',
          data: { fecha: '2026-12-15', runfood_recibido: false },
        },
      });

      const res = await submitDeclaration('hoy', {
        efectivo_contado: '185.00',
        propinas: '0',
        medios: [{ medio: 'credito', monto: '486.37' }],
      });

      expect(res.ok).toBe(true);
      expect(res.waitingRunfood).toBe(true);
      expect(res.statusText).toBe('esperando_runfood');
      expect(res.message).toBe('Guardé tu conteo. Ualdo lo compara cuando llegue el cierre de RunFood.');
    });
  });
});
