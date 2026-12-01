import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  acceptAllComparison,
  decideComparisonLine,
  getRunfoodComparison,
  normalizeComparison,
  RUNFOOD_COMPARISON_FORBIDDEN_MESSAGE,
} from '../runfoodComparisonClient';
import { request } from '../apiClient';

vi.mock('../apiClient', () => ({
  request: vi.fn(),
}));

describe('runfoodComparisonClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rechaza fecha, id, decisión o nota inválidos sin llamar a la red', async () => {
    await expect(getRunfoodComparison('26-11-2026')).rejects.toThrow();
    await expect(decideComparisonLine(0, 'aceptada')).rejects.toThrow();
    await expect(decideComparisonLine(1, 'invalida')).rejects.toThrow();
    await expect(decideComparisonLine(1, 'reconteo', 'a'.repeat(256))).rejects.toThrow();
    await expect(acceptAllComparison(-5)).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('normalizeComparison deja como null cantidades y estados ausentes o desconocidos sin mutar', () => {
    const raw = {
      id: 10,
      fecha: '2026-11-26',
      estado: 'desconocido',
      hay_mesas_abiertas: true,
      lineas: [
        {
          id: 1,
          nombre: 'Lomo',
          contado: 7,
          runfood: '',
          sentido: 'raro',
          decision: 'otra',
        },
      ],
    };
    const snapshot = JSON.stringify(raw);

    const normalized = normalizeComparison(raw);

    expect(JSON.stringify(raw)).toBe(snapshot);
    expect(normalized.estado).toBeNull();
    expect(normalized.hay_mesas_abiertas).toBe(true);
    expect(normalized.lineas[0].contado).toBe('7');
    expect(normalized.lineas[0].runfood).toBeNull();
    expect(normalized.lineas[0].sentido).toBeNull();
    expect(normalized.lineas[0].decision).toBeNull();
  });

  it('devuelve el mensaje de permiso en 403', async () => {
    request.mockResolvedValue({ ok: false, status: 403, data: null });

    const res = await getRunfoodComparison('2026-11-26');

    expect(res.ok).toBe(false);
    expect(res.error).toBe(RUNFOOD_COMPARISON_FORBIDDEN_MESSAGE);
  });
});
