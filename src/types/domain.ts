export type UserRole =
  | 'factory_owner'
  | 'merchandiser'
  | 'sample_coordinator'
  | 'production_supervisor'
  | 'qc_reviewer';

export type ApprovalStage =
  | 'Draft'
  | 'Requested'
  | 'In Review'
  | 'Revision Required'
  | 'Approved'
  | 'Rejected';

export type OrderStatus =
  | 'Draft'
  | 'Confirmed'
  | 'In Production'
  | 'Partially Shipped'
  | 'Completed'
  | 'On Hold'
  | 'Cancelled';

export type ProductionStage =
  | 'Cutting'
  | 'Stitching'
  | 'Lasting'
  | 'Finishing'
  | 'Final QC';

export type ShipmentStatus =
  | 'Packing'
  | 'Ready to Dispatch'
  | 'Dispatched'
  | 'Delivered'
  | 'On Hold';

export type PaymentStatus = 'Unpaid' | 'Partial' | 'Paid';

export type SizeSystem = 'UK' | 'EU' | 'US';

export type MaterialUnit = 'sq.ft' | 'meters' | 'pairs' | 'kg' | 'pcs' | 'rolls';

export type MaterialStatus = 'Available' | 'Low Stock' | 'Out of Stock' | 'Archived';

export type StyleStatus = 'Active' | 'In Sampling' | 'Approved' | 'Archived';

export interface Buyer {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  contactName: string;
  phone: string;
  email: string;
  paymentTerms: string;
  active: boolean;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  contactName: string;
  phone: string;
  category: string;
  active: boolean;
}

export interface StyleRevisionSnapshot {
  revision: string;
  updatedAt: string;
  updatedBy: string;
  note: string;
  colors: string[];
  sizes: string[];
  sizeRatio: Record<string, number>;
  materialSpecNote: string;
}

export interface StyleRecord {
  id: string;
  refId: string;
  styleCode: string;
  styleName: string;
  buyerId: string;
  productType: string;
  season: string;
  sizeSystem: SizeSystem;
  sizes: string[];
  colors: string[];
  /** Variant SKU references mapped as `${color}|${size}` -> SKU string */
  skuMatrix: Record<string, string>;
  /** Default pack size ratio per size label (nonnegative integers) */
  sizeRatio: Record<string, number>;
  /** Standard wholesale price per pair (INR) */
  targetPriceInr: number;
  materialSpecNote: string;
  sampleImageUrl?: string;
  /** Optional accent swatch hex for visual style card */
  swatchHex: string;
  revision: string;
  status: StyleStatus;
  active: boolean;
  approvedRevision?: string;
  approvedAt?: string;
  revisionHistory: StyleRevisionSnapshot[];
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
}

export interface SampleApproval {
  id: string;
  refId: string;
  styleId: string;
  styleRevision: string;
  sampleType: 'Proto' | 'Fit' | 'Salesman' | 'Pre-Production (PP)' | 'Shipment Sample';
  requestDate: string;
  dueDate: string;
  reviewerName: string;
  reviewerRole: string;
  stage: ApprovalStage;
  score: number; // 0-100 manually recorded demo feedback label
  notes: string;
  referenceImageUrl?: string;
  decisionDate?: string;
  decisionComment?: string;
  revisionCount: number;
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
}

export interface OrderMatrixLine {
  id: string;
  color: string;
  size: string;
  sku: string;
  orderedPairs: number;
  unitPriceInr: number;
}

export interface BuyerOrder {
  id: string;
  refId: string;
  orderNumber: string;
  buyerId: string;
  styleId: string;
  styleRevision: string;
  sampleApprovalId: string;
  orderDate: string;
  targetShipDate: string;
  requiredSizeRatio: boolean;
  sizeRatioSnapshot: Record<string, number>;
  lines: OrderMatrixLine[];
  status: OrderStatus;
  currency: 'INR';
  notes: string;
  materialReserved: boolean;
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
}

export interface MaterialMovement {
  id: string;
  date: string;
  type: 'Receipt' | 'Reserve' | 'Release' | 'Issue' | 'Return' | 'Adjustment';
  quantity: number;
  orderId?: string;
  referenceNote: string;
  recordedBy: string;
}

export interface MaterialItem {
  id: string;
  refId: string;
  materialSku: string;
  name: string;
  category: string;
  supplierId: string;
  lotNumber: string;
  unit: MaterialUnit;
  requiredQty: number;
  availableQty: number;
  reservedQty: number;
  issuedQty: number;
  returnedQty: number;
  reorderLevel: number;
  unitCostInr: number;
  linkedStyleIds: string[];
  status: MaterialStatus;
  notes: string;
  movements: MaterialMovement[];
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
}

export interface ProductionLog {
  id: string;
  refId: string;
  orderId: string;
  styleId: string;
  color: string;
  size: string;
  stage: ProductionStage;
  plannedPairs: number;
  actualPairs: number;
  rejectedPairs: number;
  reworkPairs: number;
  operatorLine: string;
  logDate: string;
  qcReviewer: string;
  exceptionApproved: boolean;
  exceptionNote?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
}

export interface CartonLine {
  color: string;
  size: string;
  pairs: number;
}

export interface PackingShipment {
  id: string;
  refId: string;
  packingListNo: string;
  orderId: string;
  buyerId: string;
  cartonNo: string;
  cartonCount: number;
  items: CartonLine[];
  acceptedPairs: number;
  totalValueInr: number;
  dispatchDate: string;
  carrierLabel: string;
  invoiceNo: string;
  invoiceAmountInr: number;
  paidAmountInr: number;
  paymentStatus: PaymentStatus;
  status: ShipmentStatus;
  simulatedDispatchNote: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  module:
    | 'styles'
    | 'samples'
    | 'orders'
    | 'materials'
    | 'production'
    | 'packing'
    | 'settings'
    | 'system';
  action: string;
  entityRef: string;
  summary: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  route: string;
  timestamp: string;
  read: boolean;
}

export interface CompanySettings {
  companyName: string;
  factoryUnit: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  gstLabel: string; // Fictional demo label only
  defaultCurrency: 'INR';
  dateFormat: string;
  workingHours: string;
  printFooterNote: string;
  numberingPrefixes: {
    style: string;
    sample: string;
    order: string;
    material: string;
    production: string;
    packing: string;
  };
  productTypes: string[];
  productionLines: string[];
  materialCategories: string[];
  enableLowStockAlerts: boolean;
  enableOverdueSampleAlerts: boolean;
  requireExceptionForStageOverflow: boolean;
  theme: 'light' | 'dark';
}

export interface DemoDatabase {
  schemaVersion: number;
  buyers: Buyer[];
  suppliers: Supplier[];
  styles: StyleRecord[];
  samples: SampleApproval[];
  orders: BuyerOrder[];
  materials: MaterialItem[];
  productionLogs: ProductionLog[];
  shipments: PackingShipment[];
  activities: ActivityEntry[];
  notifications: NotificationItem[];
  settings: CompanySettings;
  activeRole: UserRole;
}
