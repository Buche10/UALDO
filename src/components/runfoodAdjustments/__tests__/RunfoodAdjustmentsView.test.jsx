import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import RunfoodAdjustmentsView from '../RunfoodAdjustmentsView';
import * as runfoodClient from '../../../services/runfoodAdjustmentsClient';
import { setStoredUser } from '../../../services/apiClient';

const owner = { id: 1, capabilities: { role: 'owner', abilities: ['inventory.sheets.review'] } };
const kitchen = { id: 2, capabilities: { role: 'kitchen', abilities: ['inventory.count.kitchen'] } };

const line = (overrides = {}) => ({
  runfood_articulo_id: 11,
  codigo: 'A-11',
  descripcion: 'Lomo fino',
  inventory_item_id: 7,
  nombre: 'Lomo fino',
  unidad: 'kg',
  ualdo: '3.5000',
  runfood: '2.0000',
  debe_quedar: '3.5000',
  ajuste: '-1.5000',
  sentido: 'bajar',
  aplicado: false,
  runfood_despues: null,
  resultado: null,
  ...overrides,
});

const sheet = (overrides = {}) => ({
  id: null,
  guardada: false,
  fecha: '2026-11-24',
  estado: 'lista',
  motivo: null,
  momento_cierre: '2026-11-24T23:05:00-05:00',
  foto_captured_at: '2026-11-24T23:00:00-05:00',
  foto_last_seen_at: '2026-11-24T23:04:00-05:00',
  marcada_el: null,
  lineas: [line()],
  revisar_a_mano: [],
  sin_mapeo: [],
  negativos_en_runfood: 0,
  areas_pendientes: [],
  snapshot_id: 55,
  verificacion: { verificada: false, snapshot_id: null, sin_cambio: 0, distinto: 0, faltan: 0 },
  ...overrides,
});

const renderView = (props = {}) => render(<RunfoodAdjustmentsView initialDate="2026-11-24" onBack={vi.fn()} isNativeApp={false} {...props} />);

describe('RunfoodAdjustmentsView (Brief 48p, vuelta 2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setStoredUser(owner);
    vi.spyOn(runfoodClient, 'getAdjustmentSheet').mockResolvedValue({ ok: true, data: sheet() });
    vi.spyOn(runfoodClient, 'saveAdjustmentSheet').mockResolvedValue({
      ok: true,
      data: sheet({ id: 4, guardada: true, estado: 'abierta' }),
    });
    vi.spyOn(runfoodClient, 'markApplied').mockResolvedValue({
      ok: true,
      data: sheet({ id: 4, guardada: true, estado: 'pasada' }),
    });
    vi.spyOn(runfoodClient, 'downloadAdjustmentCsv').mockResolvedValue({ ok: true, blob: new Blob(['x']) });
  });

  it('no muestra nada sin inventory.sheets.review y no consulta el motor', async () => {
    setStoredUser(kitchen);

    renderView();

    expect(screen.getByText(/Solo el due\u00f1o y la administraci\u00f3n/)).toBeInTheDocument();
    expect(runfoodClient.getAdjustmentSheet).not.toHaveBeenCalled();
  });

  it('consulta la fecha inicial y muestra el estado, la l\u00ednea y el bot\u00f3n de guardar', async () => {
    renderView();

    expect(await screen.findByText('Lista')).toBeInTheDocument();
    expect(runfoodClient.getAdjustmentSheet).toHaveBeenCalledWith('2026-11-24');
    expect(screen.getByText(/A-11/)).toBeInTheDocument();
    expect(screen.getByText(/Debe quedar: 3,5 kg/)).toBeInTheDocument();
    expect(screen.getByText(/Bajar 1,5/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Guardar hoja/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Marcar como pasada/ })).not.toBeInTheDocument();
  });

  it('guarda la hoja solo cuando est\u00e1 lista y muestra el aviso', async () => {
    renderView();
    await screen.findByText('Lista');

    fireEvent.click(screen.getByRole('button', { name: /Guardar hoja/ }));

    await waitFor(() => expect(runfoodClient.saveAdjustmentSheet).toHaveBeenCalledWith('2026-11-24'));
    expect(await screen.findByText('Hoja guardada. Ya puedes pasarla a RunFood.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Marcar como pasada a RunFood/ })).toBeInTheDocument();
  });

  it('no permite guardar una hoja provisional', async () => {
    runfoodClient.getAdjustmentSheet.mockResolvedValue({
      ok: true,
      data: sheet({ estado: 'provisional', areas_pendientes: ['kitchen'] }),
    });
    renderView();

    expect(await screen.findByText('Provisional')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Guardar hoja/ })).not.toBeInTheDocument();
  });

  it('no permite guardar una hoja que ya se guard\u00f3', async () => {
    runfoodClient.getAdjustmentSheet.mockResolvedValue({
      ok: true,
      data: sheet({ id: 4, guardada: true, estado: 'abierta' }),
    });
    renderView();

    expect(await screen.findByText('Guardada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Guardar hoja/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Marcar como pasada a RunFood/ })).toBeInTheDocument();
  });

  it('marca como pasada solo despu\u00e9s de confirmar y solo con la hoja guardada', async () => {
    runfoodClient.getAdjustmentSheet.mockResolvedValue({
      ok: true,
      data: sheet({ id: 4, guardada: true, estado: 'abierta' }),
    });
    renderView();

    fireEvent.click(await screen.findByRole('button', { name: /Marcar como pasada a RunFood/ }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText(/\u00bfYa pasaste la hoja a RunFood\?/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /S\u00ed, ya la pas\u00e9/ }));

    await waitFor(() => expect(runfoodClient.markApplied).toHaveBeenCalledWith(4));
    expect(await screen.findByText('Hoja marcada como pasada a RunFood.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('no marca una hoja en vivo aunque tenga id', async () => {
    runfoodClient.getAdjustmentSheet.mockResolvedValue({ ok: true, data: sheet({ id: 4, guardada: false }) });
    renderView();

    await screen.findByText('Lista');
    expect(screen.queryByRole('button', { name: /Marcar como pasada/ })).not.toBeInTheDocument();
  });

  it('copia el n\u00famero crudo de "debe quedar" al portapapeles', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    renderView();
    fireEvent.click(await screen.findByRole('button', { name: /Copiar lo que debe quedar de Lomo fino/ }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith('3.5000'));
    expect(await screen.findByText('Copiado: 3,5.')).toBeInTheDocument();
  });

  it('avisa cuando el portapapeles no est\u00e1 disponible', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });

    renderView();
    fireEvent.click(await screen.findByRole('button', { name: /Copiar lo que debe quedar de Lomo fino/ }));

    expect(await screen.findByText('No se pudo copiar. Escribe el n\u00famero a mano.')).toBeInTheDocument();
  });

  it('oculta el CSV en la app nativa y lo explica', async () => {
    runfoodClient.getAdjustmentSheet.mockResolvedValue({
      ok: true,
      data: sheet({ id: 4, guardada: true, estado: 'abierta' }),
    });
    renderView({ isNativeApp: true });

    await screen.findByRole('button', { name: /Marcar como pasada a RunFood/ });
    expect(screen.queryByRole('button', { name: /Descargar CSV/ })).not.toBeInTheDocument();
    expect(screen.getByText('Descarga el CSV desde el navegador del computador.')).toBeInTheDocument();
  });

  it('descarga el CSV en el navegador con el nombre de la fecha', async () => {
    runfoodClient.getAdjustmentSheet.mockResolvedValue({
      ok: true,
      data: sheet({ id: 4, guardada: true, estado: 'abierta' }),
    });
    const createObjectURL = vi.fn(() => 'blob:csv');
    const revokeObjectURL = vi.fn();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderView();
    fireEvent.click(await screen.findByRole('button', { name: /Descargar CSV/ }));

    await waitFor(() => expect(runfoodClient.downloadAdjustmentCsv).toHaveBeenCalledWith(4));
    expect(createObjectURL).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(await screen.findByText('CSV descargado.')).toBeInTheDocument();
  });

  it('muestra el error del motor y permite reintentar', async () => {
    runfoodClient.getAdjustmentSheet.mockResolvedValueOnce({ ok: false, error: 'No se pudo leer la hoja.' });
    renderView();

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo leer la hoja.');
    runfoodClient.getAdjustmentSheet.mockResolvedValueOnce({ ok: true, data: sheet() });
    fireEvent.click(screen.getByRole('button', { name: /Reintentar/ }));

    expect(await screen.findByText('Lista')).toBeInTheDocument();
  });

  it('avisa cuando no hay ajustes que pasar', async () => {
    runfoodClient.getAdjustmentSheet.mockResolvedValue({ ok: true, data: sheet({ lineas: [] }) });
    renderView();

    expect(await screen.findByText(/No hay ajustes para pasar: RunFood ya coincide con lo contado\./)).toBeInTheDocument();
  });

  it('muestra los resultados de una hoja ya pasada a RunFood', async () => {
    runfoodClient.getAdjustmentSheet.mockResolvedValue({
      ok: true,
      data: sheet({
        id: 4,
        guardada: true,
        estado: 'pasada',
        lineas: [line({ resultado: 'distinto', runfood_despues: '2.5000' })],
        verificacion: { verificada: false, snapshot_id: 56, sin_cambio: 0, distinto: 1, faltan: 0 },
      }),
    });
    renderView();

    expect(await screen.findByText('Qued\u00f3 distinto')).toBeInTheDocument();
    expect(screen.getByText(/RunFood dice ahora: 2,5 kg/)).toBeInTheDocument();
    expect(screen.getByText('1 qued\u00f3 distinto.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Marcar como pasada/ })).not.toBeInTheDocument();
  });

  it('muestra los bloques de revisi\u00f3n, sin mapeo y existencias negativas', async () => {
    runfoodClient.getAdjustmentSheet.mockResolvedValue({
      ok: true,
      data: sheet({
        revisar_a_mano: [{
          inventory_item_id: 9,
          nombre: 'Queso',
          unidad: 'kg',
          articulos: [{ runfood_articulo_id: 21, codigo: 'Q-1', descripcion: 'Queso mozzarella' }],
        }],
        sin_mapeo: [{ runfood_articulo_id: 31, codigo: 'X-1', descripcion: 'Art\u00edculo suelto', existencia: '4.0000' }],
        negativos_en_runfood: 2,
      }),
    });
    renderView();

    expect(await screen.findByText('Revisar a mano (1)')).toBeInTheDocument();
    expect(screen.getByText('Queso')).toBeInTheDocument();
    expect(screen.getByText(/\(kg\): Q-1 \u00b7 Queso mozzarella/)).toBeInTheDocument();
    expect(screen.getByText('Sin mapeo (1)')).toBeInTheDocument();
    expect(screen.getByText(/X-1 \u00b7 Art\u00edculo suelto: 4/)).toBeInTheDocument();
    expect(screen.getByText('Hay 2 art\u00edculos con existencia negativa en RunFood.')).toBeInTheDocument();
  });

  it('vuelve a consultar al cambiar la fecha', async () => {
    renderView();
    await screen.findByText('Lista');

    fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2026-11-23' } });

    await waitFor(() => expect(runfoodClient.getAdjustmentSheet).toHaveBeenLastCalledWith('2026-11-23'));
  });

  it('llama a volver desde la cabecera', async () => {
    const onBack = vi.fn();
    renderView({ onBack });
    await screen.findByText('Lista');

    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));

    expect(onBack).toHaveBeenCalled();
  });
});
