import {
  BuyerOrder,
  MaterialItem,
  OrderMatrixLine,
  PackingShipment,
  ProductionLog,
  ProductionStage,
  SampleApproval,
  StyleRecord,
} from '@/types/domain';

export const PRODUCTION_STAGES: ProductionStage[] = [
  'Cutting',
  'Stitching',
  'Lasting',
  'Finishing',
  'Final QC',
];

export const SIZE_PRESETS: Record<'UK' | 'EU' | 'US', string[]> = {
  UK: ['5', '6', '7', '8', '9', '10', '11'],
  EU: ['38', '39', '40', '41', '42', '43', '44'],
  US: ['6', '7', '8', '9', '10', '11', '12'],
};

export function makeVariantKey(color: string, size: string): string {
  return `${color.trim()}|${size.trim()}`;
}

export function generateVariantSku(styleCode: string, color: string, size: string): string {
  const colorCode = color
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(2, 'X');
  return `${styleCode.toUpperCase()}-${colorCode}-${size}`;
}

export function getOrderTotalPairs(order: BuyerOrder): number {
  return order.lines.reduce((sum, line) => sum + (Number.isFinite(line.orderedPairs) ? line.orderedPairs : 0), 0);
}

export function getOrderTotalValue(order: BuyerOrder): number {
  return order.lines.reduce((sum, line) => sum + line.orderedPairs * line.unitPriceInr, 0);
}

export function getOrderMatrixTotals(lines: OrderMatrixLine[]): {
  colors: string[];
  sizes: string[];
  byColor: Record<string, number>;
  bySize: Record<string, number>;
  byColorValue: Record<string, number>;
  grandTotal: number;
  grandValue: number;
} {
  const colorSet = new Set<string>();
  const sizeSet = new Set<string>();
  const byColor: Record<string, number> = {};
  const bySize: Record<string, number> = {};
  const byColorValue: Record<string, number> = {};
  let grandTotal = 0;
  let grandValue = 0;

  for (const line of lines) {
    colorSet.add(line.color);
    sizeSet.add(line.size);
    byColor[line.color] = (byColor[line.color] ?? 0) + line.orderedPairs;
    bySize[line.size] = (bySize[line.size] ?? 0) + line.orderedPairs;
    byColorValue[line.color] = (byColorValue[line.color] ?? 0) + line.orderedPairs * line.unitPriceInr;
    grandTotal += line.orderedPairs;
    grandValue += line.orderedPairs * line.unitPriceInr;
  }

  return {
    colors: Array.from(colorSet),
    sizes: Array.from(sizeSet).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b)),
    byColor,
    bySize,
    byColorValue,
    grandTotal,
    grandValue,
  };
}

export function isRatioAligned(
  bySize: Record<string, number>,
  sizeRatio: Record<string, number>,
  sizes: string[],
): boolean {
  const activeRatios = sizes.map((s) => sizeRatio[s] ?? 0);
  const ratioSum = activeRatios.reduce((a, b) => a + b, 0);
  if (ratioSum <= 0) return true;
  const totalPairs = sizes.reduce((sum, s) => sum + (bySize[s] ?? 0), 0);
  if (totalPairs === 0) return true;
  const multiplier = totalPairs / ratioSum;
  if (!Number.isInteger(multiplier)) return false;
  return sizes.every((s) => (bySize[s] ?? 0) === (sizeRatio[s] ?? 0) * multiplier);
}

/** Only approved style revisions may progress to a buyer order */
export function getApprovedSamplesForStyle(
  samples: SampleApproval[],
  styleId: string,
): SampleApproval[] {
  return samples.filter(
    (s) => !s.archived && s.styleId === styleId && s.stage === 'Approved',
  );
}

export function isStyleEligibleForOrder(style: StyleRecord, samples: SampleApproval[]): boolean {
  if (style.archived || !style.active) return false;
  if (style.approvedRevision) return true;
  return samples.some((s) => !s.archived && s.styleId === style.id && s.stage === 'Approved');
}

/** Sum output by stage for a specific order and optionally variant */
export function getStageOutputTotals(
  logs: ProductionLog[],
  orderId: string,
  color?: string,
  size?: string,
): Record<ProductionStage, { actual: number; rejected: number; rework: number; netAccepted: number }> {
  const result: Record<ProductionStage, { actual: number; rejected: number; rework: number; netAccepted: number }> = {
    Cutting: { actual: 0, rejected: 0, rework: 0, netAccepted: 0 },
    Stitching: { actual: 0, rejected: 0, rework: 0, netAccepted: 0 },
    Lasting: { actual: 0, rejected: 0, rework: 0, netAccepted: 0 },
    Finishing: { actual: 0, rejected: 0, rework: 0, netAccepted: 0 },
    'Final QC': { actual: 0, rejected: 0, rework: 0, netAccepted: 0 },
  };

  for (const log of logs) {
    if (log.archived || log.orderId !== orderId) continue;
    if (color && log.color !== color) continue;
    if (size && log.size !== size) continue;
    result[log.stage].actual += log.actualPairs;
    result[log.stage].rejected += log.rejectedPairs;
    result[log.stage].rework += log.reworkPairs;
    result[log.stage].netAccepted += Math.max(0, log.actualPairs - log.rejectedPairs);
  }
  return result;
}

/**
 * Validates that a later stage's cumulative actual output does not exceed
 * the prior stage's net accepted output (actual - rejected) unless an exception is explicitly documented.
 */
export function checkStageOverflow(
  logs: ProductionLog[],
  order: BuyerOrder,
  stage: ProductionStage,
  color: string,
  size: string,
  additionalActualPairs: number,
  excludeLogId?: string,
): { allowed: boolean; priorStage?: ProductionStage; priorAvailable: number; projectedTotal: number; message?: string } {
  const stageIdx = PRODUCTION_STAGES.indexOf(stage);
  const filteredLogs = excludeLogId ? logs.filter((l) => l.id !== excludeLogId) : logs;
  const currentTotals = getStageOutputTotals(filteredLogs, order.id, color, size);
  const projectedTotal = currentTotals[stage].actual + additionalActualPairs;

  if (stageIdx === 0) {
    const orderedLine = order.lines.find((l) => l.color === color && l.size === size);
    const orderedLimit = orderedLine?.orderedPairs ?? 0;
    if (orderedLimit > 0 && projectedTotal > orderedLimit) {
      return {
        allowed: false,
        priorAvailable: orderedLimit,
        projectedTotal,
        message: `Cutting output (${projectedTotal} prs) exceeds ordered quantity (${orderedLimit} prs) for ${color} / ${size}.`,
      };
    }
    return { allowed: true, priorAvailable: orderedLimit, projectedTotal };
  }

  const priorStage = PRODUCTION_STAGES[stageIdx - 1];
  const priorAvailable = currentTotals[priorStage].netAccepted;
  if (projectedTotal > priorAvailable) {
    return {
      allowed: false,
      priorStage,
      priorAvailable,
      projectedTotal,
      message: `${stage} total (${projectedTotal} prs) exceeds available ${priorStage} output (${priorAvailable} prs) for ${color} / ${size}.`,
    };
  }
  return { allowed: true, priorStage, priorAvailable, projectedTotal };
}

export function getShippedPairsForOrder(shipments: PackingShipment[], orderId: string): number {
  return shipments
    .filter((s) => !s.archived && s.orderId === orderId && (s.status === 'Dispatched' || s.status === 'Delivered'))
    .reduce((sum, s) => sum + s.acceptedPairs, 0);
}

export function getPackedPairsForOrder(shipments: PackingShipment[], orderId: string): number {
  return shipments
    .filter((s) => !s.archived && s.orderId === orderId && s.status !== 'On Hold')
    .reduce((sum, s) => sum + s.acceptedPairs, 0);
}

export function getOrderRemainingToPack(order: BuyerOrder, shipments: PackingShipment[]): number {
  return Math.max(0, getOrderTotalPairs(order) - getPackedPairsForOrder(shipments, order.id));
}

export function getOrderRemainingToShip(order: BuyerOrder, shipments: PackingShipment[]): number {
  return Math.max(0, getOrderTotalPairs(order) - getShippedPairsForOrder(shipments, order.id));
}

export function getSizeShortages(
  orders: BuyerOrder[],
  shipments: PackingShipment[],
): Array<{ orderId: string; orderNumber: string; styleId: string; color: string; size: string; ordered: number; packed: number; shortage: number }> {
  const rows: Array<{ orderId: string; orderNumber: string; styleId: string; color: string; size: string; ordered: number; packed: number; shortage: number }> = [];
  for (const order of orders) {
    if (order.archived || order.status === 'Cancelled' || order.status === 'Draft') continue;
    const packedByVariant = new Map<string, number>();
    for (const s of shipments) {
      if (s.archived || s.orderId !== order.id || s.status === 'On Hold') continue;
      for (const item of s.items) {
        const key = makeVariantKey(item.color, item.size);
        packedByVariant.set(key, (packedByVariant.get(key) ?? 0) + item.pairs);
      }
    }
    for (const line of order.lines) {
      const key = makeVariantKey(line.color, line.size);
      const packed = packedByVariant.get(key) ?? 0;
      const shortage = Math.max(0, line.orderedPairs - packed);
      if (shortage > 0) {
        rows.push({
          orderId: order.id,
          orderNumber: order.orderNumber,
          styleId: order.styleId,
          color: line.color,
          size: line.size,
          ordered: line.orderedPairs,
          packed,
          shortage,
        });
      }
    }
  }
  return rows;
}

export function computeMaterialStatus(item: Pick<MaterialItem, 'availableQty' | 'reorderLevel' | 'archived'>): MaterialItem['status'] {
  if (item.archived) return 'Archived';
  if (item.availableQty <= 0) return 'Out of Stock';
  if (item.availableQty <= item.reorderLevel) return 'Low Stock';
  return 'Available';
}

export function deriveOrderStatus(order: BuyerOrder, logs: ProductionLog[], shipments: PackingShipment[]): BuyerOrder['status'] {
  if (order.status === 'Cancelled' || order.status === 'On Hold' || order.status === 'Draft') {
    return order.status;
  }
  const totalOrdered = getOrderTotalPairs(order);
  const shipped = getShippedPairsForOrder(shipments, order.id);
  if (totalOrdered > 0 && shipped >= totalOrdered) return 'Completed';
  if (shipped > 0) return 'Partially Shipped';
  const hasLogs = logs.some((l) => !l.archived && l.orderId === order.id);
  if (hasLogs) return 'In Production';
  return 'Confirmed';
}
