import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DifferencesList from '../DifferencesList';
import { validateCount } from '../../../../services/inventoryCountsClient';

vi.mock('../../../../services/inventoryCountsClient', async () => {
  const actual = await vi.importActual('../../../../services/inventoryCountsClient');
  return {
    ...actual,
    validateCount: vi.fn(),
    saveExplanations: vi.fn(),
  };
});

describe('DifferencesList con comparación RunFood', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra Vuelve a contar y nunca muestra cifras de RunFood al trabajador', () => {
    const count = {
      id: 10,
      location: 'kitchen',
      business_date: '2026-11-26',
      status: 'submitted',
      reconteo_item_ids: [7],
      lines: [
        {
          id: 1,
          item_id: 7,
          item_name: 'Lomo fino',
          unit: 'kg',
          counted_quantity: 7,
          system_quantity: 7,
          difference: 0,
          runfood: 999.99,
          contado_runfood: 7,
        },
      ],
    };

    render(<DifferencesList count={count} canValidate={false} onBack={vi.fn()} />);

    expect(screen.getByText(/Vuelve a contar: Lomo fino/)).toBeTruthy();
    expect(screen.queryByText(/999\.99/)).toBeNull();
  });

  it('al validar con 422 de RunFood muestra el mensaje y el enlace Revisar diferencias', async () => {
    validateCount.mockResolvedValue({
      ok: false,
      status: 422,
      error: 'Faltan discrepancias con RunFood por revisar.',
    });
    const onOpenRunfoodComparison = vi.fn();
    const count = {
      id: 10,
      location: 'kitchen',
      business_date: '2026-11-26',
      status: 'submitted',
      lines: [
        {
          id: 1,
          item_id: 7,
          item_name: 'Lomo fino',
          unit: 'kg',
          counted_quantity: 7,
          system_quantity: 8,
          difference: -1,
          explanation_cause: 'merma_no_registrada',
        },
      ],
    };

    render(
      <DifferencesList
        count={count}
        canValidate={true}
        onOpenRunfoodComparison={onOpenRunfoodComparison}
        onBack={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Validar/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar validación' }));

    expect(await screen.findByText('Faltan discrepancias con RunFood por revisar.')).toBeTruthy();
    const link = screen.getByRole('button', { name: 'Revisar diferencias' });
    fireEvent.click(link);
    await waitFor(() => expect(onOpenRunfoodComparison).toHaveBeenCalledWith('2026-11-26'));
  });
});
