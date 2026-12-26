import { describe, it, expect } from 'vitest';
import {
  checkStageOverflow,
  computeMaterialStatus,
  deriveOrderStatus,
  generateVariantSku,
  getOrderMatrixTotals,
  getSizeShortages,
  isRatioAligned,
} from '@/lib/rules';
import { createSeedDatabase } from '@/data/seed';

describe('LEO FootwearPro Domain Rules', () => {
  it('generates structured variant SKUs', () => {
    expect(generateVariantSku('FP-DERBY-101', 'Obsidian Black', '8')).toBe('FP-DERBY-101-OBS-8');
    expect(generateVariantSku('FP-SNKR-204', 'Coral Accent', '41')).toBe('FP-SNKR-204-COR-41');
  });

  it('reconciles order matrix row, column, and grand totals accurately', () => {
    const totals = getOrderMatrixTotals([
      { id: '1', color: 'Black', size: '7', sku: 'S-B-7', orderedPairs: 20, unitPriceInr: 1000 },
      { id: '2', color: 'Black', size: '8', sku: 'S-B-8', orderedPairs: 30, unitPriceInr: 1000 },
      { id: '3', color: 'Tan', size: '7', sku: 'S-T-7', orderedPairs: 10, unitPriceInr: 1000 },
    ]);
    expect(totals.byColor['Black']).toBe(50);
    expect(totals.byColor['Tan']).toBe(10);
    expect(totals.bySize['7']).toBe(30);
    expect(totals.bySize['8']).toBe(30);
    expect(totals.grandTotal).toBe(60);
    expect(totals.grandValue).toBe(60000);
  });

  it('validates pack size ratio alignment', () => {
    const ratio = { '6': 1, '7': 2, '8': 3 };
    expect(isRatioAligned({ '6': 10, '7': 20, '8': 30 }, ratio, ['6', '7', '8'])).toBe(true);
    expect(isRatioAligned({ '6': 10, '7': 21, '8': 30 }, ratio, ['6', '7', '8'])).toBe(false);
  });

  it('blocks later production stage output that exceeds prior net accepted quantity', () => {
    const db = createSeedDatabase();
    const ord = db.orders.find((o) => o.id === 'ord-03')!;
    // ord-03 Espresso Brown / 8 has Cutting=36 (0 rej), Stitching=34 (1 rej => 33 net)
    const check = checkStageOverflow(db.productionLogs, ord, 'Lasting', 'Espresso Brown', '8', 35);
    expect(check.allowed).toBe(false);
    expect(check.priorStage).toBe('Stitching');
    expect(check.priorAvailable).toBe(33);

    const okCheck = checkStageOverflow(db.productionLogs, ord, 'Lasting', 'Espresso Brown', '8', 30);
    expect(okCheck.allowed).toBe(true);
  });

  it('computes material stock status thresholds', () => {
    expect(computeMaterialStatus({ availableQty: 0, reorderLevel: 50 })).toBe('Out of Stock');
    expect(computeMaterialStatus({ availableQty: 40, reorderLevel: 50 })).toBe('Low Stock');
    expect(computeMaterialStatus({ availableQty: 120, reorderLevel: 50 })).toBe('Available');
    expect(computeMaterialStatus({ availableQty: 120, reorderLevel: 50, archived: true })).toBe('Archived');
  });

  it('computes size shortages and completed status for seed orders', () => {
    const db = createSeedDatabase();
    const ord1 = db.orders.find((o) => o.id === 'ord-01')!;
    expect(deriveOrderStatus(ord1, db.productionLogs, db.shipments)).toBe('Completed');

    const shortages = getSizeShortages(db.orders, db.shipments);
    expect(shortages.some((s) => s.orderId === 'ord-01')).toBe(false);
    expect(shortages.some((s) => s.orderId === 'ord-02')).toBe(true);
  });
});
