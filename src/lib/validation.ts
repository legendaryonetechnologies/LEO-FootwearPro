import { z } from 'zod';

export const styleSchema = z.object({
  styleCode: z.string().trim().min(2, 'Style code is required').max(32),
  styleName: z.string().trim().min(2, 'Style name is required').max(80),
  buyerId: z.string().trim().min(1, 'Select a buyer'),
  productType: z.string().trim().min(1, 'Select a product type'),
  season: z.string().trim().min(2, 'Season is required'),
  sizeSystem: z.enum(['UK', 'EU', 'US']),
  colors: z.array(z.string().trim().min(1)).min(1, 'Add at least one colour'),
  sizes: z.array(z.string().trim().min(1)).min(1, 'Select at least one size'),
  targetPriceInr: z.number().finite().min(0, 'Target price must be non-negative'),
  materialSpecNote: z.string().trim().max(500),
  revision: z.string().trim().min(1, 'Revision label is required'),
  swatchHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#ff5a3c'),
  active: z.boolean().default(true),
});

export const sampleSchema = z.object({
  styleId: z.string().trim().min(1, 'Select a style'),
  styleRevision: z.string().trim().min(1, 'Revision is required'),
  sampleType: z.enum(['Proto', 'Fit', 'Salesman', 'Pre-Production (PP)', 'Shipment Sample']),
  dueDate: z.string().trim().min(1, 'Due date is required'),
  reviewerName: z.string().trim().min(2, 'Reviewer name is required'),
  reviewerRole: z.string().trim().min(2, 'Reviewer role is required'),
  score: z.number().finite().min(0).max(100),
  notes: z.string().trim().max(600),
});

export const materialSchema = z.object({
  materialSku: z.string().trim().min(2, 'Material SKU is required').max(32),
  name: z.string().trim().min(2, 'Material name is required').max(80),
  category: z.string().trim().min(1, 'Select category'),
  supplierId: z.string().trim().min(1, 'Select supplier'),
  lotNumber: z.string().trim().min(2, 'Lot number is required'),
  unit: z.enum(['sq.ft', 'meters', 'pairs', 'kg', 'pcs', 'rolls']),
  requiredQty: z.number().finite().min(0, 'Must be non-negative'),
  availableQty: z.number().finite().min(0, 'Must be non-negative'),
  reorderLevel: z.number().finite().min(0, 'Must be non-negative'),
  unitCostInr: z.number().finite().min(0, 'Must be non-negative'),
  notes: z.string().trim().max(400),
});

export const productionLogSchema = z.object({
  orderId: z.string().trim().min(1, 'Select an order'),
  color: z.string().trim().min(1, 'Select colour'),
  size: z.string().trim().min(1, 'Select size'),
  stage: z.enum(['Cutting', 'Stitching', 'Lasting', 'Finishing', 'Final QC']),
  plannedPairs: z.number().int().min(0, 'Planned pairs must be non-negative'),
  actualPairs: z.number().int().min(0, 'Actual pairs must be non-negative'),
  rejectedPairs: z.number().int().min(0, 'Rejected pairs must be non-negative'),
  reworkPairs: z.number().int().min(0, 'Rework pairs must be non-negative'),
  operatorLine: z.string().trim().min(1, 'Select operator / line'),
  logDate: z.string().trim().min(1, 'Date is required'),
  qcReviewer: z.string().trim().min(2, 'QC reviewer label required'),
  exceptionApproved: z.boolean().default(false),
  exceptionNote: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(400),
});

export const backupSchema = z.object({
  schemaVersion: z.number().int().min(1),
  buyers: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  suppliers: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  styles: z.array(z.object({ id: z.string(), styleCode: z.string(), buyerId: z.string() }).passthrough()),
  samples: z.array(z.object({ id: z.string(), styleId: z.string() }).passthrough()),
  orders: z.array(z.object({ id: z.string(), orderNumber: z.string(), styleId: z.string(), buyerId: z.string() }).passthrough()),
  materials: z.array(z.object({ id: z.string(), materialSku: z.string(), supplierId: z.string() }).passthrough()),
  productionLogs: z.array(z.object({ id: z.string(), orderId: z.string() }).passthrough()),
  shipments: z.array(z.object({ id: z.string(), orderId: z.string(), buyerId: z.string() }).passthrough()),
  activities: z.array(z.object({ id: z.string() }).passthrough()).optional(),
  notifications: z.array(z.object({ id: z.string() }).passthrough()).optional(),
  settings: z.object({ companyName: z.string() }).passthrough(),
});
