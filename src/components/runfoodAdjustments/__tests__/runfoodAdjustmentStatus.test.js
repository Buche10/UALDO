import { describe, it, expect } from 'vitest';
import {
  formatMoment,
  formatReadingTime,
  pendingAreasText,
  resultView,
  sheetStatusView,
  verificationText,
} from '../runfoodAdjustmentStatus';

describe('runfoodAdjustmentStatus (Brief 48p, vuelta 2)', () => {
  it('formatea el momento del cierre en la hora del negocio', () => {
    const moment = formatMoment('2026-11-24T23:05:00-05:00');
    expect(moment).toContain('24');
    expect(moment).toContain('23:05');

    expect(formatMoment(null)).toBe('');
    expect(formatMoment('no-es-fecha')).toBe('');
    expect(formatReadingTime('2026-11-24T23:04:00-05:00')).toBe('23:04');
  });

  it('nombra las areas pendientes en espanol', () => {
    expect(pendingAreasText([])).toBe('');
    expect(pendingAreasText(['kitchen'])).toBe('Cocina');
    expect(pendingAreasText(['kitchen', 'lounge'])).toBe('Cocina y Sal\u00f3n');
    expect(pendingAreasText(['kitchen', 'lounge', 'warehouse'])).toBe('Cocina, Sal\u00f3n y Bodega');
  });

  it('describe el estado lista con el momento del cierre', () => {
    const view = sheetStatusView({ estado: 'lista', momento_cierre: '2026-11-24T23:05:00-05:00' });

    expect(view.label).toBe('Lista');
    expect(view.tone).toBe('success');
    expect(view.description).toContain('23:05');
    expect(view.warning).toBe('');
  });

  it('avisa que la hoja provisional no se pase todavia', () => {
    const view = sheetStatusView({ estado: 'provisional', areas_pendientes: ['kitchen', 'lounge'] });

    expect(view.label).toBe('Provisional');
    expect(view.tone).toBe('warning');
    expect(view.description).toBe('Falta validar Cocina y Sal\u00f3n.');
    expect(view.warning).toBe('N\u00fameros en vivo: no los pases todav\u00eda.');
  });

  it('explica las hojas desactualizada, sin lectura del cierre y sin foto', () => {
    const stale = sheetStatusView({
      estado: 'desactualizada',
      motivo: 'La \u00faltima lectura de RunFood est\u00e1 vieja.',
      foto_last_seen_at: '2026-11-24T22:00:00-05:00',
    });
    expect(stale).toMatchObject({ label: 'Desactualizada', tone: 'warning' });
    expect(stale.warning).toContain('22:00');

    const noClose = sheetStatusView({ estado: 'sin_foto_del_cierre', motivo: 'Sin foto del cierre.' });
    expect(noClose).toMatchObject({ label: 'Sin lectura del cierre', tone: 'warning', description: 'Sin foto del cierre.' });

    const noPhoto = sheetStatusView({ estado: 'sin_foto' });
    expect(noPhoto).toMatchObject({ label: 'Sin datos de RunFood', tone: 'muted' });
  });

  it('describe las hojas guardada, pasada y verificada', () => {
    expect(sheetStatusView({ estado: 'abierta', momento_cierre: '2026-11-24T23:05:00-05:00' })).toMatchObject({
      label: 'Guardada',
      tone: 'primary',
    });
    expect(sheetStatusView({ estado: 'pasada' })).toMatchObject({ label: 'Pasada a RunFood', tone: 'primary' });
    expect(sheetStatusView({ estado: 'verificada' })).toMatchObject({ label: 'Verificada', tone: 'success' });
  });

  it('cae en un estado sin datos cuando el motor manda algo desconocido', () => {
    expect(sheetStatusView({ estado: 'otro' })).toMatchObject({ label: 'Sin datos de RunFood', tone: 'muted' });
    expect(sheetStatusView(null).label).toBe('Sin datos de RunFood');
  });

  it('resume la verificacion con singular y plural', () => {
    expect(verificationText(null)).toBe('');
    expect(verificationText({ verificada: true })).toBe('Todas las l\u00edneas quedaron igual.');
    expect(verificationText({ sin_cambio: 1, distinto: 0 })).toBe('1 no se pas\u00f3.');
    expect(verificationText({ sin_cambio: 2, distinto: 1 })).toBe('2 no se pasaron y 1 qued\u00f3 distinto.');
    expect(verificationText({ sin_cambio: 0, distinto: 0 })).toBe('');
  });

  it('etiqueta el resultado de cada linea', () => {
    expect(resultView('igual')).toEqual({ label: 'Qued\u00f3 igual', tone: 'success' });
    expect(resultView('sin_cambio')).toEqual({ label: 'No se pas\u00f3', tone: 'warning' });
    expect(resultView('distinto')).toEqual({ label: 'Qued\u00f3 distinto', tone: 'error' });
    expect(resultView('otro')).toBeNull();
    expect(resultView(null)).toBeNull();
  });
});
