import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { request } from '../apiClient';
import {
  clearRateLimitPauses,
  parseRetryAfter,
  rateLimitGroup,
  DEFAULT_WAIT_SECONDS,
  MAX_WAIT_SECONDS,
} from '../rateLimit';

const mockResponse = (status, body, retryAfter = null) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: {
    get: (name) => {
      const key = name.toLowerCase();
      if (key === 'content-type') return 'application/json';
      if (key === 'retry-after') return retryAfter;
      return null;
    },
  },
  json: async () => body,
});

describe('apiClient ante 429 del motor', () => {
  beforeEach(() => {
    clearRateLimitPauses();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    clearRateLimitPauses();
  });

  it('muestra un aviso en español con los segundos de Retry-After, no el texto del servidor', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      mockResponse(429, { message: 'Too Many Attempts.' }, '42'),
    ));

    const res = await request('/restaurant/sales/today');

    expect(res.ok).toBe(false);
    expect(res.status).toBe(429);
    expect(res.retryAfter).toBe(42);
    expect(res.error).toBe('Hay demasiadas consultas seguidas. Espera 42 s y vuelve a intentar.');
    expect(res.error).not.toContain('Too Many Attempts');
  });

  it('durante la pausa no vuelve a consultar ese grupo de rutas', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T12:00:00Z'));
    const fetchMock = vi.fn().mockResolvedValue(mockResponse(429, { message: 'Too Many Attempts.' }, '30'));
    vi.stubGlobal('fetch', fetchMock);

    await request('/restaurant/sales/today');
    vi.setSystemTime(new Date('2026-12-19T12:00:10Z'));
    const second = await request('/restaurant/sales/summary?from=2026-12-12&to=2026-12-18');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second.status).toBe(429);
    expect(second.retryAfter).toBe(20);
  });

  it('la pausa no bloquea otras pantallas', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(mockResponse(429, {}, '30'))
      .mockResolvedValueOnce(mockResponse(200, { count: 3 }));
    vi.stubGlobal('fetch', fetchMock);

    await request('/restaurant/sales/today');
    const other = await request('/notifications/unread-count');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(other.ok).toBe(true);
  });

  it('al terminar la pausa vuelve a consultar', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T12:00:00Z'));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(mockResponse(429, {}, '5'))
      .mockResolvedValueOnce(mockResponse(200, { ok: 1 }));
    vi.stubGlobal('fetch', fetchMock);

    await request('/restaurant/sales/today');
    vi.setSystemTime(new Date('2026-12-19T12:00:06Z'));
    const res = await request('/restaurant/sales/today');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.ok).toBe(true);
  });
});

describe('rateLimit utilidades', () => {
  it('usa la espera por defecto si no llega Retry-After', () => {
    expect(parseRetryAfter(null)).toBe(DEFAULT_WAIT_SECONDS);
    expect(parseRetryAfter('no-es-fecha')).toBe(DEFAULT_WAIT_SECONDS);
  });

  it('acepta fecha HTTP y acota la espera', () => {
    const now = Date.parse('2026-12-19T12:00:00Z');
    expect(parseRetryAfter('Sat, 19 Dec 2026 12:00:15 GMT', now)).toBe(15);
    expect(parseRetryAfter('99999', now)).toBe(MAX_WAIT_SECONDS);
    expect(parseRetryAfter('0', now)).toBe(1);
  });

  it('agrupa por los dos primeros tramos de la ruta', () => {
    expect(rateLimitGroup('/restaurant/sales/items?page=2')).toBe('/restaurant/sales');
    expect(rateLimitGroup('restaurant/sales/today')).toBe('/restaurant/sales');
    expect(rateLimitGroup('/me')).toBe('/me');
  });
});
