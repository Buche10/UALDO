import { describe, it, expect, vi, afterEach } from 'vitest';
import { request, requestBlob, uploadFile, UALDO_CLIENT_HEADERS } from '../apiClient';

const jsonResponse = (body = {}) => ({
  status: 200,
  ok: true,
  headers: { get: () => 'application/json' },
  json: async () => body,
  text: async () => JSON.stringify(body),
});

const blobResponse = () => ({
  status: 200,
  ok: true,
  headers: { get: () => 'text/csv' },
  blob: async () => new Blob(['a;b'], { type: 'text/csv' }),
});

describe('apiClient X-Ualdo-Client (Brief 48p)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('expone la cabecera de la app', () => {
    expect(UALDO_CLIENT_HEADERS).toEqual({ 'X-Ualdo-Client': 'pwa' });
  });

  it('toda petición JSON lleva X-Ualdo-Client: pwa', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await request('/inventory/control-sheets');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].headers['X-Ualdo-Client']).toBe('pwa');
  });

  it('las descargas de archivos también llevan la cabecera', async () => {
    const fetchMock = vi.fn().mockResolvedValue(blobResponse());
    vi.stubGlobal('fetch', fetchMock);

    const res = await requestBlob('/inventory/runfood-adjustments/1.csv');

    expect(res.ok).toBe(true);
    expect(fetchMock.mock.calls[0][1].headers['X-Ualdo-Client']).toBe('pwa');
  });

  it('las subidas de archivos también llevan la cabecera', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await uploadFile('/incidents/1/evidence', new Blob(['x']));

    expect(fetchMock.mock.calls[0][1].headers['X-Ualdo-Client']).toBe('pwa');
  });
});
