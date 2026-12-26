import { create } from 'zustand';
import {
  ActivityEntry,
  ApprovalStage,
  BuyerOrder,
  CompanySettings,
  DemoDatabase,
  MaterialItem,
  NotificationItem,
  PackingShipment,
  ProductionLog,
  SampleApproval,
  StyleRecord,
  UserRole,
} from '@/types/domain';
import { createSeedDatabase } from '@/data/seed';
import { ROLE_DEFINITIONS } from '@/lib/permissions';
import {
  checkStageOverflow,
  computeMaterialStatus,
  deriveOrderStatus,
  generateVariantSku,
  getOrderTotalPairs,
  makeVariantKey,
} from '@/lib/rules';
import { nowIso, todayIso, uid } from '@/lib/format';
import { backupSchema } from '@/lib/validation';

const STORAGE_KEY = 'leo_footwearpro_db_v1';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

function loadDatabase(): DemoDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedDatabase();
    const parsed = JSON.parse(raw) as DemoDatabase;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.styles)) {
      return createSeedDatabase();
    }
    return parsed;
  } catch {
    return createSeedDatabase();
  }
}

function persistDatabase(db: DemoDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function appendActivity(
  activities: ActivityEntry[],
  role: UserRole,
  module: ActivityEntry['module'],
  action: string,
  entityRef: string,
  summary: string,
): ActivityEntry[] {
  const actor = ROLE_DEFINITIONS[role];
  const entry: ActivityEntry = {
    id: uid('act'),
    timestamp: nowIso(),
    actorName: actor.demoName,
    actorRole: role,
    module,
    action,
    entityRef,
    summary,
  };
  return [entry, ...activities].slice(0, 120);
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

interface AppState extends DemoDatabase {
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Role & theme
  setActiveRole: (role: UserRole) => void;
  toggleTheme: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Styles & Size Matrices
  addStyle: (input: Omit<StyleRecord, 'id' | 'refId' | 'skuMatrix' | 'revisionHistory' | 'createdAt' | 'updatedAt' | 'status'>) => ActionResult;
  updateStyle: (id: string, patch: Partial<StyleRecord>, revisionNote?: string) => ActionResult;
  duplicateStyle: (id: string) => ActionResult;
  toggleArchiveStyle: (id: string) => ActionResult;

  // Samples & Buyer Approvals
  addSample: (input: Omit<SampleApproval, 'id' | 'refId' | 'stage' | 'revisionCount' | 'createdAt' | 'updatedAt'>) => ActionResult;
  updateSampleStage: (id: string, stage: ApprovalStage, decisionComment?: string, score?: number) => ActionResult;
  updateSample: (id: string, patch: Partial<SampleApproval>) => ActionResult;
  toggleArchiveSample: (id: string) => ActionResult;

  // Buyer Orders
  addOrder: (input: Omit<BuyerOrder, 'id' | 'refId' | 'status' | 'materialReserved' | 'createdAt' | 'updatedAt'>) => ActionResult;
  updateOrder: (id: string, patch: Partial<BuyerOrder>) => ActionResult;
  reserveMaterialsForOrder: (orderId: string) => ActionResult;
  cancelOrder: (orderId: string, reason: string) => ActionResult;
  toggleArchiveOrder: (id: string) => ActionResult;

  // Materials & Components
  addMaterial: (input: Omit<MaterialItem, 'id' | 'refId' | 'reservedQty' | 'issuedQty' | 'returnedQty' | 'status' | 'movements' | 'createdAt' | 'updatedAt'>) => ActionResult;
  updateMaterial: (id: string, patch: Partial<MaterialItem>) => ActionResult;
  recordMaterialMovement: (
    materialId: string,
    type: 'Receipt' | 'Reserve' | 'Release' | 'Issue' | 'Return' | 'Adjustment',
    quantity: number,
    referenceNote: string,
    orderId?: string,
  ) => ActionResult;
  toggleArchiveMaterial: (id: string) => ActionResult;

  // Production & QC
  addProductionLog: (input: Omit<ProductionLog, 'id' | 'refId' | 'styleId' | 'createdAt' | 'updatedAt'>) => ActionResult;
  updateProductionLog: (id: string, patch: Partial<ProductionLog>) => ActionResult;
  toggleArchiveProductionLog: (id: string) => ActionResult;

  // Packing & Shipment
  addShipment: (input: Omit<PackingShipment, 'id' | 'refId' | 'buyerId' | 'acceptedPairs' | 'totalValueInr' | 'paymentStatus' | 'createdAt' | 'updatedAt'>) => ActionResult;
  updateShipment: (id: string, patch: Partial<PackingShipment>) => ActionResult;
  recordShipmentPayment: (id: string, additionalAmountInr: number) => ActionResult;
  toggleArchiveShipment: (id: string) => ActionResult;

  // Settings & Data Management
  updateSettings: (patch: Partial<CompanySettings>) => void;
  importBackupJson: (jsonText: string) => ActionResult;
  resetDemoData: () => void;
  exportBackupJson: () => string;
}

const initialDb = loadDatabase();

function extractDb(state: AppState): DemoDatabase {
  return {
    schemaVersion: state.schemaVersion,
    buyers: state.buyers,
    suppliers: state.suppliers,
    styles: state.styles,
    samples: state.samples,
    orders: state.orders,
    materials: state.materials,
    productionLogs: state.productionLogs,
    shipments: state.shipments,
    activities: state.activities,
    notifications: state.notifications,
    settings: state.settings,
    activeRole: state.activeRole,
  };
}

export const useAppStore = create<AppState>((set, get) => ({
  ...initialDb,
  toasts: [],

  pushToast: (toast) => {
    const id = uid('toast');
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3800);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setActiveRole: (role) => {
    set((s) => {
      const next = {
        ...extractDb(s),
        activeRole: role,
        activities: appendActivity(
          s.activities,
          role,
          'system',
          'Role Switched',
          ROLE_DEFINITIONS[role].shortLabel,
          `Switched demo session to ${ROLE_DEFINITIONS[role].label} (${ROLE_DEFINITIONS[role].demoName}).`,
        ),
      };
      persistDatabase(next);
      return { activeRole: role, activities: next.activities };
    });
  },

  toggleTheme: () => {
    set((s) => {
      const theme: 'light' | 'dark' = s.settings.theme === 'dark' ? 'light' : 'dark';
      const settings = { ...s.settings, theme };
      persistDatabase({ ...extractDb(s), settings });
      return { settings };
    });
  },

  markNotificationRead: (id) => {
    set((s) => {
      const notifications = s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
      persistDatabase({ ...extractDb(s), notifications });
      return { notifications };
    });
  },

  markAllNotificationsRead: () => {
    set((s) => {
      const notifications = s.notifications.map((n) => ({ ...n, read: true }));
      persistDatabase({ ...extractDb(s), notifications });
      return { notifications };
    });
  },

  addStyle: (input) => {
    const s = get();
    const exists = s.styles.some((st) => st.styleCode.toLowerCase() === input.styleCode.trim().toLowerCase() && !st.archived);
    if (exists) {
      return { ok: false, error: `Style code "${input.styleCode}" already exists.` };
    }
    const id = uid('sty');
    const num = String(s.styles.length + 1).padStart(3, '0');
    const refId = `${s.settings.numberingPrefixes.style}-2026-${num}`;
    const skuMatrix: Record<string, string> = {};
    for (const c of input.colors) {
      for (const sz of input.sizes) {
        skuMatrix[makeVariantKey(c, sz)] = generateVariantSku(input.styleCode, c, sz);
      }
    }
    const now = nowIso();
    const newStyle: StyleRecord = {
      ...input,
      id,
      refId,
      skuMatrix,
      status: 'Active',
      revisionHistory: [
        {
          revision: input.revision,
          updatedAt: now,
          updatedBy: ROLE_DEFINITIONS[s.activeRole].demoName,
          note: 'Initial style & size matrix created',
          colors: [...input.colors],
          sizes: [...input.sizes],
          sizeRatio: { ...input.sizeRatio },
          materialSpecNote: input.materialSpecNote,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    const nextStyles = [newStyle, ...s.styles];
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'styles',
      'Created Style',
      newStyle.styleCode,
      `Registered style ${newStyle.styleCode} (${newStyle.colors.length} colours × ${newStyle.sizes.length} sizes).`,
    );
    const next = { ...extractDb(s), styles: nextStyles, activities: nextActivities };
    persistDatabase(next);
    set({ styles: nextStyles, activities: nextActivities });
    return { ok: true, id };
  },

  updateStyle: (id, patch, revisionNote) => {
    const s = get();
    const existing = s.styles.find((st) => st.id === id);
    if (!existing) return { ok: false, error: 'Style not found.' };
    if (patch.styleCode) {
      const dup = s.styles.some(
        (st) => st.id !== id && !st.archived && st.styleCode.toLowerCase() === patch.styleCode!.trim().toLowerCase(),
      );
      if (dup) return { ok: false, error: `Style code "${patch.styleCode}" is already used.` };
    }
    const now = nowIso();
    const colors = patch.colors ?? existing.colors;
    const sizes = patch.sizes ?? existing.sizes;
    const styleCode = patch.styleCode ?? existing.styleCode;
    const skuMatrix: Record<string, string> = {};
    for (const c of colors) {
      for (const sz of sizes) {
        const key = makeVariantKey(c, sz);
        skuMatrix[key] = patch.skuMatrix?.[key] ?? existing.skuMatrix[key] ?? generateVariantSku(styleCode, c, sz);
      }
    }
    const revisionChanged = patch.revision && patch.revision !== existing.revision;
    const revisionHistory = revisionChanged || revisionNote
      ? [
          {
            revision: patch.revision ?? existing.revision,
            updatedAt: now,
            updatedBy: ROLE_DEFINITIONS[s.activeRole].demoName,
            note: revisionNote ?? `Updated matrix to ${patch.revision ?? existing.revision}`,
            colors: [...colors],
            sizes: [...sizes],
            sizeRatio: { ...(patch.sizeRatio ?? existing.sizeRatio) },
            materialSpecNote: patch.materialSpecNote ?? existing.materialSpecNote,
          },
          ...existing.revisionHistory,
        ]
      : existing.revisionHistory;

    const nextStyles = s.styles.map((st) =>
      st.id === id ? { ...st, ...patch, colors, sizes, skuMatrix, revisionHistory, updatedAt: now } : st,
    );
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'styles',
      'Updated Style',
      styleCode,
      revisionNote || `Updated style matrix for ${styleCode}.`,
    );
    const next = { ...extractDb(s), styles: nextStyles, activities: nextActivities };
    persistDatabase(next);
    set({ styles: nextStyles, activities: nextActivities });
    return { ok: true, id };
  },

  duplicateStyle: (id) => {
    const s = get();
    const src = s.styles.find((st) => st.id === id);
    if (!src) return { ok: false, error: 'Style not found.' };
    const newCode = `${src.styleCode}-COPY`;
    let uniqueCode = newCode;
    let counter = 2;
    while (s.styles.some((st) => st.styleCode.toLowerCase() === uniqueCode.toLowerCase())) {
      uniqueCode = `${newCode}-${counter++}`;
    }
    return get().addStyle({
      styleCode: uniqueCode,
      styleName: `${src.styleName} (Copy)`,
      buyerId: src.buyerId,
      productType: src.productType,
      season: src.season,
      sizeSystem: src.sizeSystem,
      sizes: [...src.sizes],
      colors: [...src.colors],
      sizeRatio: { ...src.sizeRatio },
      targetPriceInr: src.targetPriceInr,
      materialSpecNote: src.materialSpecNote,
      swatchHex: src.swatchHex,
      revision: 'Rev 1',
      active: true,
    });
  },

  toggleArchiveStyle: (id) => {
    const s = get();
    const target = s.styles.find((st) => st.id === id);
    if (!target) return { ok: false, error: 'Style not found.' };
    const archived = !target.archived;
    const nextStyles: StyleRecord[] = s.styles.map((st) =>
      st.id === id
        ? {
            ...st,
            archived,
            status: (archived ? 'Archived' : st.approvedRevision ? 'Approved' : 'Active') as StyleRecord['status'],
            updatedAt: nowIso(),
          }
        : st,
    );
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'styles',
      archived ? 'Archived Style' : 'Restored Style',
      target.styleCode,
      `${archived ? 'Archived' : 'Restored'} style ${target.styleCode}.`,
    );
    persistDatabase({ ...extractDb(s), styles: nextStyles, activities: nextActivities });
    set({ styles: nextStyles, activities: nextActivities });
    return { ok: true, id };
  },

  addSample: (input) => {
    const s = get();
    const style = s.styles.find((st) => st.id === input.styleId);
    if (!style) return { ok: false, error: 'Referenced style not found.' };
    const id = uid('smp');
    const num = String(s.samples.length + 1).padStart(3, '0');
    const refId = `${s.settings.numberingPrefixes.sample}-2026-${num}`;
    const now = nowIso();
    const newSample: SampleApproval = {
      ...input,
      id,
      refId,
      stage: 'Requested',
      revisionCount: 1,
      createdAt: now,
      updatedAt: now,
    };
    const nextSamples = [newSample, ...s.samples];
    const nextStyles: StyleRecord[] = s.styles.map((st) =>
      st.id === style.id && st.status === 'Active' ? { ...st, status: 'In Sampling' as const, updatedAt: now } : st,
    );
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'samples',
      'Sample Requested',
      refId,
      `Created ${input.sampleType} sample request for ${style.styleCode} (${input.styleRevision}).`,
    );
    const next = { ...extractDb(s), samples: nextSamples, styles: nextStyles, activities: nextActivities };
    persistDatabase(next);
    set({ samples: nextSamples, styles: nextStyles, activities: nextActivities });
    return { ok: true, id };
  },

  updateSampleStage: (id, stage, decisionComment, score) => {
    const s = get();
    const sample = s.samples.find((sp) => sp.id === id);
    if (!sample) return { ok: false, error: 'Sample not found.' };
    const style = s.styles.find((st) => st.id === sample.styleId);
    const now = nowIso();
    const isFinalDecision = stage === 'Approved' || stage === 'Rejected';
    const nextSamples = s.samples.map((sp) =>
      sp.id === id
        ? {
            ...sp,
            stage,
            score: score !== undefined ? score : sp.score,
            decisionComment: decisionComment ?? sp.decisionComment,
            decisionDate: isFinalDecision ? todayIso() : sp.decisionDate,
            revisionCount: stage === 'Revision Required' ? sp.revisionCount + 1 : sp.revisionCount,
            updatedAt: now,
          }
        : sp,
    );
    let nextStyles = s.styles;
    let nextNotifications = s.notifications;
    if (stage === 'Approved' && style) {
      nextStyles = s.styles.map((st) =>
        st.id === style.id
          ? {
              ...st,
              status: 'Approved',
              approvedRevision: sample.styleRevision,
              approvedAt: todayIso(),
              updatedAt: now,
            }
          : st,
      );
      const ntf: NotificationItem = {
        id: uid('ntf'),
        title: 'Sample Approved',
        message: `${style.styleCode} (${sample.styleRevision}) is now unlocked for buyer orders.`,
        severity: 'success',
        route: '/orders',
        timestamp: now,
        read: false,
      };
      nextNotifications = [ntf, ...s.notifications].slice(0, 30);
    }
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'samples',
      `Sample ${stage}`,
      sample.refId,
      `Moved ${sample.refId} (${style?.styleCode ?? sample.styleId} ${sample.styleRevision}) to ${stage}.`,
    );
    persistDatabase({
      ...extractDb(s),
      samples: nextSamples,
      styles: nextStyles,
      notifications: nextNotifications,
      activities: nextActivities,
    });
    set({ samples: nextSamples, styles: nextStyles, notifications: nextNotifications, activities: nextActivities });
    return { ok: true, id };
  },

  updateSample: (id, patch) => {
    const s = get();
    const target = s.samples.find((sp) => sp.id === id);
    if (!target) return { ok: false, error: 'Sample not found.' };
    const nextSamples = s.samples.map((sp) => (sp.id === id ? { ...sp, ...patch, updatedAt: nowIso() } : sp));
    persistDatabase({ ...extractDb(s), samples: nextSamples });
    set({ samples: nextSamples });
    return { ok: true, id };
  },

  toggleArchiveSample: (id) => {
    const s = get();
    const target = s.samples.find((sp) => sp.id === id);
    if (!target) return { ok: false, error: 'Sample not found.' };
    const archived = !target.archived;
    const nextSamples = s.samples.map((sp) => (sp.id === id ? { ...sp, archived, updatedAt: nowIso() } : sp));
    persistDatabase({ ...extractDb(s), samples: nextSamples });
    set({ samples: nextSamples });
    return { ok: true, id };
  },

  addOrder: (input) => {
    const s = get();
    const dup = s.orders.some((o) => !o.archived && o.orderNumber.toLowerCase() === input.orderNumber.trim().toLowerCase());
    if (dup) return { ok: false, error: `Order number "${input.orderNumber}" already exists.` };
    const style = s.styles.find((st) => st.id === input.styleId);
    if (!style) return { ok: false, error: 'Style not found.' };

    // Strict business rule: only approved style revision may progress to order
    const approvedSample = s.samples.find(
      (sp) =>
        !sp.archived &&
        sp.styleId === input.styleId &&
        sp.stage === 'Approved' &&
        (sp.id === input.sampleApprovalId || sp.styleRevision === input.styleRevision),
    );
    if (!approvedSample) {
      return {
        ok: false,
        error: `Style ${style.styleCode} (${input.styleRevision}) does not have an Approved sample record yet.`,
      };
    }

    const totalPairs = input.lines.reduce((sum, l) => sum + l.orderedPairs, 0);
    if (totalPairs <= 0) {
      return { ok: false, error: 'Enter at least 1 ordered pair in the size matrix.' };
    }

    const id = uid('ord');
    const num = String(s.orders.length + 1).padStart(3, '0');
    const refId = `ORD-2026-${num}`;
    const now = nowIso();
    const newOrder: BuyerOrder = {
      ...input,
      id,
      refId,
      sampleApprovalId: approvedSample.id,
      status: 'Confirmed',
      materialReserved: false,
      createdAt: now,
      updatedAt: now,
    };
    const nextOrders = [newOrder, ...s.orders];
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'orders',
      'Order Matrix Created',
      newOrder.orderNumber,
      `Accepted ${totalPairs} pairs for ${style.styleCode} (${input.styleRevision}).`,
    );
    persistDatabase({ ...extractDb(s), orders: nextOrders, activities: nextActivities });
    set({ orders: nextOrders, activities: nextActivities });
    return { ok: true, id };
  },

  updateOrder: (id, patch) => {
    const s = get();
    const existing = s.orders.find((o) => o.id === id);
    if (!existing) return { ok: false, error: 'Order not found.' };
    const nextOrders = s.orders.map((o) => (o.id === id ? { ...o, ...patch, updatedAt: nowIso() } : o));
    persistDatabase({ ...extractDb(s), orders: nextOrders });
    set({ orders: nextOrders });
    return { ok: true, id };
  },

  reserveMaterialsForOrder: (orderId) => {
    const s = get();
    const order = s.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    if (order.materialReserved) return { ok: false, error: 'Materials are already reserved for this order.' };
    const totalPairs = getOrderTotalPairs(order);
    const linkedMats = s.materials.filter((m) => !m.archived && m.linkedStyleIds.includes(order.styleId));
    if (linkedMats.length === 0) {
      return { ok: false, error: 'No materials are linked to this style. Link a material first.' };
    }
    const now = todayIso();
    const nextMaterials = s.materials.map((m) => {
      if (m.archived || !m.linkedStyleIds.includes(order.styleId)) return m;
      // Simple deterministic demo reservation factor per pair
      const reserveQty = m.unit === 'pairs' ? totalPairs : m.unit === 'pcs' ? totalPairs : Math.max(1, Math.round(totalPairs * 0.5));
      const actualReserve = Math.min(m.availableQty, reserveQty);
      if (actualReserve <= 0) return m;
      const availableQty = Math.max(0, m.availableQty - actualReserve);
      const reservedQty = m.reservedQty + actualReserve;
      return {
        ...m,
        availableQty,
        reservedQty,
        status: computeMaterialStatus({ availableQty, reorderLevel: m.reorderLevel, archived: m.archived }),
        movements: [
          {
            id: uid('mv'),
            date: now,
            type: 'Reserve' as const,
            quantity: actualReserve,
            orderId,
            referenceNote: `Auto-reserved for ${order.orderNumber} (${totalPairs} prs)`,
            recordedBy: ROLE_DEFINITIONS[s.activeRole].demoName,
          },
          ...m.movements,
        ],
        updatedAt: nowIso(),
      };
    });
    const nextOrders = s.orders.map((o) =>
      o.id === orderId ? { ...o, materialReserved: true, updatedAt: nowIso() } : o,
    );
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'materials',
      'Materials Reserved',
      order.orderNumber,
      `Reserved linked component lots for ${order.orderNumber}.`,
    );
    persistDatabase({ ...extractDb(s), materials: nextMaterials, orders: nextOrders, activities: nextActivities });
    set({ materials: nextMaterials, orders: nextOrders, activities: nextActivities });
    return { ok: true, id: orderId };
  },

  cancelOrder: (orderId, reason) => {
    const s = get();
    const order = s.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    const nextOrders = s.orders.map((o) =>
      o.id === orderId ? { ...o, status: 'Cancelled' as const, notes: `${o.notes} [Cancelled: ${reason}]`, updatedAt: nowIso() } : o,
    );
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'orders',
      'Order Cancelled',
      order.orderNumber,
      `Cancelled order ${order.orderNumber}: ${reason}`,
    );
    persistDatabase({ ...extractDb(s), orders: nextOrders, activities: nextActivities });
    set({ orders: nextOrders, activities: nextActivities });
    return { ok: true, id: orderId };
  },

  toggleArchiveOrder: (id) => {
    const s = get();
    const target = s.orders.find((o) => o.id === id);
    if (!target) return { ok: false, error: 'Order not found.' };
    const archived = !target.archived;
    const nextOrders = s.orders.map((o) => (o.id === id ? { ...o, archived, updatedAt: nowIso() } : o));
    persistDatabase({ ...extractDb(s), orders: nextOrders });
    set({ orders: nextOrders });
    return { ok: true, id };
  },

  addMaterial: (input) => {
    const s = get();
    const dup = s.materials.some((m) => !m.archived && m.materialSku.toLowerCase() === input.materialSku.trim().toLowerCase());
    if (dup) return { ok: false, error: `Material SKU "${input.materialSku}" already exists.` };
    const id = uid('mat');
    const num = String(s.materials.length + 1).padStart(3, '0');
    const refId = `${s.settings.numberingPrefixes.material}-2026-${num}`;
    const now = nowIso();
    const status = computeMaterialStatus({ availableQty: input.availableQty, reorderLevel: input.reorderLevel });
    const newMat: MaterialItem = {
      ...input,
      id,
      refId,
      reservedQty: 0,
      issuedQty: 0,
      returnedQty: 0,
      status,
      movements: [
        {
          id: uid('mv'),
          date: todayIso(),
          type: 'Receipt',
          quantity: input.availableQty,
          referenceNote: `Opening stock receipt (${input.lotNumber})`,
          recordedBy: ROLE_DEFINITIONS[s.activeRole].demoName,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    const nextMaterials = [newMat, ...s.materials];
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'materials',
      'Added Material',
      newMat.materialSku,
      `Added ${newMat.name} (${newMat.availableQty} ${newMat.unit}).`,
    );
    persistDatabase({ ...extractDb(s), materials: nextMaterials, activities: nextActivities });
    set({ materials: nextMaterials, activities: nextActivities });
    return { ok: true, id };
  },

  updateMaterial: (id, patch) => {
    const s = get();
    const target = s.materials.find((m) => m.id === id);
    if (!target) return { ok: false, error: 'Material not found.' };
    const nextMaterials = s.materials.map((m) => {
      if (m.id !== id) return m;
      const merged = { ...m, ...patch, updatedAt: nowIso() };
      merged.status = computeMaterialStatus({
        availableQty: merged.availableQty,
        reorderLevel: merged.reorderLevel,
        archived: merged.archived,
      });
      return merged;
    });
    persistDatabase({ ...extractDb(s), materials: nextMaterials });
    set({ materials: nextMaterials });
    return { ok: true, id };
  },

  recordMaterialMovement: (materialId, type, quantity, referenceNote, orderId) => {
    const s = get();
    const m = s.materials.find((item) => item.id === materialId);
    if (!m) return { ok: false, error: 'Material not found.' };
    if (quantity <= 0) return { ok: false, error: 'Quantity must be greater than 0.' };

    let availableQty = m.availableQty;
    let reservedQty = m.reservedQty;
    let issuedQty = m.issuedQty;
    let returnedQty = m.returnedQty;

    if (type === 'Receipt') {
      availableQty += quantity;
    } else if (type === 'Reserve') {
      if (quantity > availableQty) {
        return { ok: false, error: `Cannot reserve ${quantity} ${m.unit}; only ${availableQty} available.` };
      }
      availableQty -= quantity;
      reservedQty += quantity;
    } else if (type === 'Release') {
      if (quantity > reservedQty) {
        return { ok: false, error: `Cannot release ${quantity} ${m.unit}; only ${reservedQty} reserved.` };
      }
      reservedQty -= quantity;
      availableQty += quantity;
    } else if (type === 'Issue') {
      if (quantity > availableQty + reservedQty) {
        return { ok: false, error: `Insufficient stock to issue ${quantity} ${m.unit}.` };
      }
      const fromReserved = Math.min(reservedQty, quantity);
      const fromAvailable = quantity - fromReserved;
      reservedQty -= fromReserved;
      availableQty -= fromAvailable;
      issuedQty += quantity;
    } else if (type === 'Return') {
      availableQty += quantity;
      returnedQty += quantity;
    } else if (type === 'Adjustment') {
      availableQty = Math.max(0, availableQty - quantity);
    }

    const updated: MaterialItem = {
      ...m,
      availableQty,
      reservedQty,
      issuedQty,
      returnedQty,
      status: computeMaterialStatus({ availableQty, reorderLevel: m.reorderLevel, archived: m.archived }),
      movements: [
        {
          id: uid('mv'),
          date: todayIso(),
          type,
          quantity,
          orderId,
          referenceNote,
          recordedBy: ROLE_DEFINITIONS[s.activeRole].demoName,
        },
        ...m.movements,
      ],
      updatedAt: nowIso(),
    };
    const nextMaterials = s.materials.map((item) => (item.id === materialId ? updated : item));
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'materials',
      `Material ${type}`,
      m.materialSku,
      `${type} ${quantity} ${m.unit} on ${m.materialSku} (${referenceNote}).`,
    );
    persistDatabase({ ...extractDb(s), materials: nextMaterials, activities: nextActivities });
    set({ materials: nextMaterials, activities: nextActivities });
    return { ok: true, id: materialId };
  },

  toggleArchiveMaterial: (id) => {
    const s = get();
    const target = s.materials.find((m) => m.id === id);
    if (!target) return { ok: false, error: 'Material not found.' };
    const archived = !target.archived;
    const nextMaterials = s.materials.map((m) =>
      m.id === id
        ? {
            ...m,
            archived,
            status: computeMaterialStatus({ availableQty: m.availableQty, reorderLevel: m.reorderLevel, archived }),
            updatedAt: nowIso(),
          }
        : m,
    );
    persistDatabase({ ...extractDb(s), materials: nextMaterials });
    set({ materials: nextMaterials });
    return { ok: true, id };
  },

  addProductionLog: (input) => {
    const s = get();
    const order = s.orders.find((o) => o.id === input.orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    if (input.rejectedPairs > input.actualPairs) {
      return { ok: false, error: 'Rejected pairs cannot exceed actual pairs logged.' };
    }
    if (s.settings.requireExceptionForStageOverflow) {
      const check = checkStageOverflow(
        s.productionLogs,
        order,
        input.stage,
        input.color,
        input.size,
        input.actualPairs,
      );
      if (!check.allowed && !input.exceptionApproved) {
        return {
          ok: false,
          error: `${check.message} Enable "Documented Exception" with a note to proceed.`,
        };
      }
      if (!check.allowed && input.exceptionApproved && !input.exceptionNote?.trim()) {
        return { ok: false, error: 'Please provide an exception note explaining the overflow.' };
      }
    }

    const id = uid('prd');
    const num = String(s.productionLogs.length + 1).padStart(3, '0');
    const refId = `${s.settings.numberingPrefixes.production}-2026-${num}`;
    const now = nowIso();
    const newLog: ProductionLog = {
      ...input,
      id,
      refId,
      styleId: order.styleId,
      createdAt: now,
      updatedAt: now,
    };
    const nextLogs = [newLog, ...s.productionLogs];
    const nextOrders = s.orders.map((o) =>
      o.id === order.id ? { ...o, status: deriveOrderStatus(o, nextLogs, s.shipments), updatedAt: now } : o,
    );
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'production',
      `${input.stage} Logged`,
      refId,
      `${order.orderNumber} (${input.color}/${input.size}): ${input.actualPairs} actual, ${input.rejectedPairs} rejected.`,
    );
    persistDatabase({ ...extractDb(s), productionLogs: nextLogs, orders: nextOrders, activities: nextActivities });
    set({ productionLogs: nextLogs, orders: nextOrders, activities: nextActivities });
    return { ok: true, id };
  },

  updateProductionLog: (id, patch) => {
    const s = get();
    const existing = s.productionLogs.find((l) => l.id === id);
    if (!existing) return { ok: false, error: 'Production log not found.' };
    const nextLogs = s.productionLogs.map((l) => (l.id === id ? { ...l, ...patch, updatedAt: nowIso() } : l));
    persistDatabase({ ...extractDb(s), productionLogs: nextLogs });
    set({ productionLogs: nextLogs });
    return { ok: true, id };
  },

  toggleArchiveProductionLog: (id) => {
    const s = get();
    const existing = s.productionLogs.find((l) => l.id === id);
    if (!existing) return { ok: false, error: 'Production log not found.' };
    const archived = !existing.archived;
    const nextLogs = s.productionLogs.map((l) => (l.id === id ? { ...l, archived, updatedAt: nowIso() } : l));
    persistDatabase({ ...extractDb(s), productionLogs: nextLogs });
    set({ productionLogs: nextLogs });
    return { ok: true, id };
  },

  addShipment: (input) => {
    const s = get();
    const order = s.orders.find((o) => o.id === input.orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    const acceptedPairs = input.items.reduce((sum, item) => sum + item.pairs, 0);
    if (acceptedPairs <= 0) return { ok: false, error: 'Enter at least 1 accepted pair in the carton.' };

    // Calculate value using order line unit price snapshot
    const totalValueInr = input.items.reduce((sum, item) => {
      const line = order.lines.find((l) => l.color === item.color && l.size === item.size);
      const unitPrice = line?.unitPriceInr ?? order.lines[0]?.unitPriceInr ?? 0;
      return sum + item.pairs * unitPrice;
    }, 0);

    const invoiceAmountInr = input.invoiceAmountInr || totalValueInr;
    const paidAmountInr = Math.min(input.paidAmountInr || 0, invoiceAmountInr);
    const paymentStatus: PackingShipment['paymentStatus'] =
      paidAmountInr <= 0 ? 'Unpaid' : paidAmountInr >= invoiceAmountInr ? 'Paid' : 'Partial';

    const id = uid('shp');
    const num = String(s.shipments.length + 1).padStart(3, '0');
    const refId = `PKL-2026-${num}`;
    const now = nowIso();
    const newShipment: PackingShipment = {
      ...input,
      id,
      refId,
      buyerId: order.buyerId,
      acceptedPairs,
      totalValueInr,
      invoiceAmountInr,
      paidAmountInr,
      paymentStatus,
      createdAt: now,
      updatedAt: now,
    };
    const nextShipments = [newShipment, ...s.shipments];
    const nextOrders = s.orders.map((o) =>
      o.id === order.id ? { ...o, status: deriveOrderStatus(o, s.productionLogs, nextShipments), updatedAt: now } : o,
    );
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'packing',
      'Packing List Created',
      newShipment.packingListNo,
      `Packed ${acceptedPairs} pairs for ${order.orderNumber} (${newShipment.status}).`,
    );
    persistDatabase({ ...extractDb(s), shipments: nextShipments, orders: nextOrders, activities: nextActivities });
    set({ shipments: nextShipments, orders: nextOrders, activities: nextActivities });
    return { ok: true, id };
  },

  updateShipment: (id, patch) => {
    const s = get();
    const existing = s.shipments.find((sh) => sh.id === id);
    if (!existing) return { ok: false, error: 'Shipment not found.' };
    const now = nowIso();
    const nextShipments = s.shipments.map((sh) => (sh.id === id ? { ...sh, ...patch, updatedAt: now } : sh));
    const nextOrders = s.orders.map((o) =>
      o.id === existing.orderId ? { ...o, status: deriveOrderStatus(o, s.productionLogs, nextShipments), updatedAt: now } : o,
    );
    const nextActivities = appendActivity(
      s.activities,
      s.activeRole,
      'packing',
      'Shipment Updated',
      existing.packingListNo,
      `Updated ${existing.packingListNo}${patch.status ? ` → ${patch.status}` : ''}.`,
    );
    persistDatabase({ ...extractDb(s), shipments: nextShipments, orders: nextOrders, activities: nextActivities });
    set({ shipments: nextShipments, orders: nextOrders, activities: nextActivities });
    return { ok: true, id };
  },

  recordShipmentPayment: (id, additionalAmountInr) => {
    const s = get();
    const existing = s.shipments.find((sh) => sh.id === id);
    if (!existing) return { ok: false, error: 'Shipment not found.' };
    if (additionalAmountInr <= 0) return { ok: false, error: 'Payment amount must be greater than zero.' };
    const paidAmountInr = Math.min(existing.invoiceAmountInr, existing.paidAmountInr + additionalAmountInr);
    const paymentStatus: PackingShipment['paymentStatus'] =
      paidAmountInr >= existing.invoiceAmountInr ? 'Paid' : paidAmountInr > 0 ? 'Partial' : 'Unpaid';
    return get().updateShipment(id, { paidAmountInr, paymentStatus });
  },

  toggleArchiveShipment: (id) => {
    const s = get();
    const existing = s.shipments.find((sh) => sh.id === id);
    if (!existing) return { ok: false, error: 'Shipment not found.' };
    const archived = !existing.archived;
    const nextShipments = s.shipments.map((sh) => (sh.id === id ? { ...sh, archived, updatedAt: nowIso() } : sh));
    const nextOrders = s.orders.map((o) =>
      o.id === existing.orderId ? { ...o, status: deriveOrderStatus(o, s.productionLogs, nextShipments), updatedAt: nowIso() } : o,
    );
    persistDatabase({ ...extractDb(s), shipments: nextShipments, orders: nextOrders });
    set({ shipments: nextShipments, orders: nextOrders });
    return { ok: true, id };
  },

  updateSettings: (patch) => {
    set((s) => {
      const settings = { ...s.settings, ...patch };
      const activities = appendActivity(
        s.activities,
        s.activeRole,
        'settings',
        'Settings Saved',
        'Configuration',
        `Updated demo factory configuration.`,
      );
      persistDatabase({ ...extractDb(s), settings, activities });
      return { settings, activities };
    });
  },

  exportBackupJson: () => {
    return JSON.stringify(extractDb(get()), null, 2);
  },

  importBackupJson: (jsonText) => {
    try {
      const raw = JSON.parse(jsonText);
      const parsed = backupSchema.safeParse(raw);
      if (!parsed.success) {
        return {
          ok: false,
          error: `Backup schema invalid: ${parsed.error.issues[0]?.message ?? 'check JSON structure'}. Existing data was preserved.`,
        };
      }
      const next = raw as DemoDatabase;
      // Integrity check: ensure linked buyer/style IDs exist
      const buyerIds = new Set(next.buyers.map((b) => b.id));
      const styleIds = new Set(next.styles.map((st) => st.id));
      if (next.orders.some((o) => !buyerIds.has(o.buyerId) || !styleIds.has(o.styleId))) {
        return {
          ok: false,
          error: 'Backup contains orders referencing missing buyers or styles. Import aborted.',
        };
      }
      persistDatabase(next);
      set({ ...next });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Invalid JSON file. Existing data was preserved.' };
    }
  },

  resetDemoData: () => {
    const fresh = createSeedDatabase();
    persistDatabase(fresh);
    set({ ...fresh });
  },
}));
