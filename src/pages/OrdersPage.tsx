import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  Eye,
  Lock,
  AlertTriangle,
  CheckCircle2,
  Layers,
  ShoppingBag,
  Ban,
} from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  StatusBadge,
  inputClass,
} from '@/components/ui/Primitives';
import { useAppStore } from '@/store/useAppStore';
import { ROLE_DEFINITIONS } from '@/lib/permissions';
import {
  generateVariantSku,
  getApprovedSamplesForStyle,
  getOrderMatrixTotals,
  getOrderRemainingToShip,
  getOrderTotalPairs,
  getOrderTotalValue,
  getPackedPairsForOrder,
  getShippedPairsForOrder,
  getSizeShortages,
  isRatioAligned,
  makeVariantKey,
} from '@/lib/rules';
import { formatDateShort, formatInr, formatInrCompact, formatNumber, todayIso } from '@/lib/format';
import { exportToCsv, exportToExcel } from '@/lib/exports';
import { BuyerOrder, OrderMatrixLine } from '@/types/domain';

export const OrdersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const orders = useAppStore((s) => s.orders);
  const styles = useAppStore((s) => s.styles);
  const buyers = useAppStore((s) => s.buyers);
  const samples = useAppStore((s) => s.samples);
  const shipments = useAppStore((s) => s.shipments);
  const activeRole = useAppStore((s) => s.activeRole);
  const addOrder = useAppStore((s) => s.addOrder);
  const reserveMaterialsForOrder = useAppStore((s) => s.reserveMaterialsForOrder);
  const cancelOrder = useAppStore((s) => s.cancelOrder);
  const pushToast = useAppStore((s) => s.pushToast);

  const perms = ROLE_DEFINITIONS[activeRole].permissions;

  const [tab, setTab] = useState<'orders' | 'shortages'>(
    searchParams.get('tab') === 'shortages' ? 'shortages' : 'orders',
  );
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [detailId, setDetailId] = useState<string | null>(null);

  // Create order matrix state
  const [createOpen, setCreateOpen] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [selectedStyleId, setSelectedStyleId] = useState('');
  const [targetShipDate, setTargetShipDate] = useState(todayIso());
  const [requiredSizeRatio, setRequiredSizeRatio] = useState(true);
  const [unitPriceInr, setUnitPriceInr] = useState(1450);
  const [matrixQty, setMatrixQty] = useState<Record<string, number>>({});
  const [orderNotes, setOrderNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Only styles with at least one Approved sample revision are eligible
  const eligibleStyles = useMemo(
    () => styles.filter((st) => !st.archived && getApprovedSamplesForStyle(samples, st.id).length > 0),
    [styles, samples],
  );

  useEffect(() => {
    const id = searchParams.get('id');
    if (id) setDetailId(id);
    if (searchParams.get('tab') === 'shortages') setTab('shortages');
    if (searchParams.get('new') === '1' && perms.canCreateOrder) {
      openCreate(searchParams.get('styleId') ?? undefined);
      searchParams.delete('new');
      searchParams.delete('styleId');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  function initMatrixForStyle(stId: string, multiplier = 10) {
    const st = styles.find((x) => x.id === stId);
    if (!st) return;
    setUnitPriceInr(st.targetPriceInr);
    const next: Record<string, number> = {};
    for (const c of st.colors) {
      for (const sz of st.sizes) {
        next[makeVariantKey(c, sz)] = (st.sizeRatio[sz] ?? 1) * multiplier;
      }
    }
    setMatrixQty(next);
  }

  function openCreate(prefillStyleId?: string) {
    const st = eligibleStyles.find((x) => x.id === prefillStyleId) ?? eligibleStyles[0];
    setOrderNumber(`PO-DEMO-${Math.floor(4200 + Math.random() * 500)}`);
    setSelectedStyleId(st?.id ?? '');
    setTargetShipDate(todayIso());
    setRequiredSizeRatio(true);
    setOrderNotes('');
    setFormError('');
    if (st) initMatrixForStyle(st.id, 10);
    setCreateOpen(true);
  }

  const selectedStyle = useMemo(
    () => styles.find((st) => st.id === selectedStyleId) ?? null,
    [styles, selectedStyleId],
  );

  const liveMatrixLines: OrderMatrixLine[] = useMemo(() => {
    if (!selectedStyle) return [];
    const lines: OrderMatrixLine[] = [];
    for (const c of selectedStyle.colors) {
      for (const sz of selectedStyle.sizes) {
        const key = makeVariantKey(c, sz);
        const qty = Math.max(0, Math.round(Number(matrixQty[key] ?? 0)));
        if (qty > 0) {
          lines.push({
            id: key,
            color: c,
            size: sz,
            sku: selectedStyle.skuMatrix[key] ?? generateVariantSku(selectedStyle.styleCode, c, sz),
            orderedPairs: qty,
            unitPriceInr: Number(unitPriceInr) || selectedStyle.targetPriceInr,
          });
        }
      }
    }
    return lines;
  }, [selectedStyle, matrixQty, unitPriceInr]);

  const liveTotals = useMemo(() => getOrderMatrixTotals(liveMatrixLines), [liveMatrixLines]);
  const ratioOk = useMemo(() => {
    if (!selectedStyle || !requiredSizeRatio) return true;
    return isRatioAligned(liveTotals.bySize, selectedStyle.sizeRatio, selectedStyle.sizes);
  }, [selectedStyle, requiredSizeRatio, liveTotals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (o.archived) return false;
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (q) {
        const buyerName = buyers.find((b) => b.id === o.buyerId)?.name.toLowerCase() ?? '';
        const stCode = styles.find((st) => st.id === o.styleId)?.styleCode.toLowerCase() ?? '';
        if (!o.orderNumber.toLowerCase().includes(q) && !buyerName.includes(q) && !stCode.includes(q)) return false;
      }
      return true;
    });
  }, [orders, buyers, styles, search, statusFilter]);

  const shortages = useMemo(() => getSizeShortages(orders, shipments), [orders, shipments]);

  const detailOrder: BuyerOrder | null = useMemo(
    () => orders.find((o) => o.id === detailId) ?? null,
    [orders, detailId],
  );

  function handleSaveOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStyle) {
      setFormError('Select an approved style first.');
      return;
    }
    const approved = getApprovedSamplesForStyle(samples, selectedStyle.id)[0];
    if (!approved) {
      setFormError('Selected style does not have an approved sample revision.');
      return;
    }
    if (liveMatrixLines.length === 0) {
      setFormError('Enter quantities for at least one colour/size variant.');
      return;
    }
    const res = addOrder({
      orderNumber: orderNumber.trim(),
      buyerId: selectedStyle.buyerId,
      styleId: selectedStyle.id,
      styleRevision: approved.styleRevision,
      sampleApprovalId: approved.id,
      orderDate: todayIso(),
      targetShipDate,
      requiredSizeRatio,
      sizeRatioSnapshot: { ...selectedStyle.sizeRatio },
      lines: liveMatrixLines,
      currency: 'INR',
      notes: orderNotes,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to create order matrix');
      return;
    }
    pushToast({
      type: 'success',
      title: 'Buyer Order Matrix Accepted',
      message: `${orderNumber} · ${formatNumber(liveTotals.grandTotal)} pairs created.`,
    });
    setCreateOpen(false);
  }

  function handleExport(kind: 'csv' | 'xlsx') {
    const rows = filtered.map((o) => ({
      'Order No': o.orderNumber,
      Buyer: buyers.find((b) => b.id === o.buyerId)?.name ?? o.buyerId,
      Style: styles.find((st) => st.id === o.styleId)?.styleCode ?? o.styleId,
      Revision: o.styleRevision,
      'Ordered Pairs': getOrderTotalPairs(o),
      'Packed Pairs': getPackedPairsForOrder(shipments, o.id),
      'Shipped Pairs': getShippedPairsForOrder(shipments, o.id),
      'Order Value (INR)': getOrderTotalValue(o),
      'Target Ship Date': o.targetShipDate,
      'Materials Reserved': o.materialReserved ? 'Yes' : 'No',
      Status: o.status,
    }));
    if (kind === 'csv') exportToCsv('leo-footwearpro-orders', rows);
    else exportToExcel('leo-footwearpro-orders', 'Orders', rows);
    pushToast({ type: 'info', title: `Exported ${kind.toUpperCase()}`, message: `${rows.length} orders exported.` });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Buyer Order Matrix"
        subtitle="Validate row/column totals against size ratios and track completion versus target shipment dates."
        badge={`${filtered.length} Orders`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
            {perms.canCreateOrder && (
              <Button variant="primary" size="sm" onClick={() => openCreate()}>
                <Plus className="h-3.5 w-3.5" /> New Order Matrix
              </Button>
            )}
          </>
        }
      />

      {/* Tabs & Filters */}
      <Card className="p-3">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-1 rounded-lg border border-chalk-200 bg-chalk-100 p-0.5 dark:border-zinc-700 dark:bg-ink-900">
            <button
              type="button"
              onClick={() => setTab('orders')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === 'orders' ? 'bg-white text-ink-900 shadow-xs dark:bg-zinc-800 dark:text-white' : 'text-chalk-500'
              }`}
            >
              Order Matrix List ({filtered.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('shortages')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === 'shortages' ? 'bg-white text-coral-600 shadow-xs dark:bg-zinc-800 dark:text-coral-400' : 'text-chalk-500'
              }`}
            >
              Size Shortages ({shortages.length})
            </button>
          </div>
          {tab === 'orders' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-chalk-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search PO, buyer, style..."
                  className="w-full rounded-lg border border-chalk-300 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-chalk-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Confirmed">Confirmed</option>
                <option value="In Production">In Production</option>
                <option value="Partially Shipped">Partially Shipped</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          )}
        </div>
      </Card>

      {tab === 'orders' ? (
        filtered.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-5 w-5" />}
            title="No buyer orders match"
            description="Only styles with an approved sample revision can be converted into a Buyer Order Matrix."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-chalk-200 bg-chalk-50 text-[11px] font-bold uppercase tracking-wider text-chalk-500 dark:border-zinc-800 dark:bg-ink-900 dark:text-zinc-400">
                    <th className="px-4 py-2.5">Order No</th>
                    <th className="px-4 py-2.5">Buyer / Style</th>
                    <th className="px-4 py-2.5 text-right">Ordered</th>
                    <th className="px-4 py-2.5 text-right">Shipped</th>
                    <th className="px-4 py-2.5 text-right">Value (INR)</th>
                    <th className="px-4 py-2.5">Target Ship</th>
                    <th className="px-4 py-2.5">Materials</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
                  {filtered.map((o) => {
                    const buyer = buyers.find((b) => b.id === o.buyerId);
                    const st = styles.find((x) => x.id === o.styleId);
                    const total = getOrderTotalPairs(o);
                    const shipped = getShippedPairsForOrder(shipments, o.id);
                    const pct = total > 0 ? Math.min(100, Math.round((shipped / total) * 100)) : 0;
                    return (
                      <tr key={o.id} className="hover:bg-chalk-50 dark:hover:bg-zinc-800/40">
                        <td className="px-4 py-3 font-mono font-bold text-ink-900 dark:text-white">{o.orderNumber}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink-900 dark:text-white">{st?.styleCode ?? o.styleId} ({o.styleRevision})</div>
                          <div className="text-[11px] text-chalk-500">{buyer?.name ?? o.buyerId}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">{formatNumber(total)}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">{formatNumber(shipped)}</div>
                          <div className="mt-1 h-1.5 w-20 ml-auto rounded-full bg-chalk-200 dark:bg-zinc-700 overflow-hidden">
                            <div className="h-full bg-coral-500" style={{ width: `${pct}%` }} />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{formatInrCompact(getOrderTotalValue(o))}</td>
                        <td className="px-4 py-3 font-mono text-[11px]">{formatDateShort(o.targetShipDate)}</td>
                        <td className="px-4 py-3">
                          {o.materialReserved ? (
                            <StatusBadge label="Reserved" tone="success" />
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const res = reserveMaterialsForOrder(o.id);
                                pushToast(
                                  res.ok
                                    ? { type: 'success', title: 'Materials Reserved', message: `Linked lots reserved for ${o.orderNumber}.` }
                                    : { type: 'warning', title: 'Reservation Notice', message: res.error },
                                );
                              }}
                            >
                              <Layers className="h-3 w-3" /> Reserve
                            </Button>
                          )}
                        </td>
                        <td className="px-4 py-3"><StatusBadge label={o.status} /></td>
                        <td className="px-4 py-3 text-right">
                          <Button variant="ghost" size="sm" onClick={() => setDetailId(o.id)}>
                            <Eye className="h-3.5 w-3.5" /> Matrix
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-chalk-200 bg-chalk-50 text-[11px] font-bold uppercase tracking-wider text-chalk-500 dark:border-zinc-800 dark:bg-ink-900 dark:text-zinc-400">
                  <th className="px-4 py-2.5">Order</th>
                  <th className="px-4 py-2.5">Style</th>
                  <th className="px-4 py-2.5">Colour</th>
                  <th className="px-4 py-2.5">Size</th>
                  <th className="px-4 py-2.5 text-right">Ordered</th>
                  <th className="px-4 py-2.5 text-right">Packed</th>
                  <th className="px-4 py-2.5 text-right text-coral-600">Shortage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
                {shortages.map((row, i) => {
                  const st = styles.find((x) => x.id === row.styleId);
                  return (
                    <tr key={i} className="hover:bg-chalk-50 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-2.5 font-mono font-bold">{row.orderNumber}</td>
                      <td className="px-4 py-2.5">{st?.styleCode ?? row.styleId}</td>
                      <td className="px-4 py-2.5">{row.color}</td>
                      <td className="px-4 py-2.5 font-mono font-semibold">{row.size}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{row.ordered}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{row.packed}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-coral-600 dark:text-coral-400">{row.shortage}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Detail Matrix Modal */}
      <Modal
        open={Boolean(detailOrder)}
        onClose={() => {
          setDetailId(null);
          if (searchParams.get('id')) {
            searchParams.delete('id');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        title={detailOrder ? `Order Matrix: ${detailOrder.orderNumber}` : ''}
        subtitle={
          detailOrder
            ? `${buyers.find((b) => b.id === detailOrder.buyerId)?.name ?? ''} · ${styles.find((st) => st.id === detailOrder.styleId)?.styleCode ?? ''} (${detailOrder.styleRevision})`
            : ''
        }
        maxWidth="4xl"
        footer={
          detailOrder && (
            <div className="flex flex-wrap items-center justify-between w-full gap-2">
              <div>
                {detailOrder.status !== 'Cancelled' && detailOrder.status !== 'Completed' && perms.canCreateOrder && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      cancelOrder(detailOrder.id, 'Cancelled by demo user');
                      pushToast({ type: 'warning', title: 'Order Cancelled' });
                      setDetailId(null);
                    }}
                  >
                    <Ban className="h-3.5 w-3.5" /> Cancel Order
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!detailOrder.materialReserved && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const res = reserveMaterialsForOrder(detailOrder.id);
                      pushToast(
                        res.ok
                          ? { type: 'success', title: 'Materials Reserved' }
                          : { type: 'warning', title: 'Reservation Notice', message: res.error },
                      );
                    }}
                  >
                    Reserve Materials
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={() => navigate(`/production?orderId=${detailOrder.id}`)}>
                  Production Logs
                </Button>
                <Button variant="primary" size="sm" onClick={() => navigate(`/packing?new=1&orderId=${detailOrder.id}`)}>
                  Pack Cartons
                </Button>
              </div>
            </div>
          )
        }
      >
        {detailOrder && (() => {
          const totals = getOrderMatrixTotals(detailOrder.lines);
          const shipped = getShippedPairsForOrder(shipments, detailOrder.id);
          const remaining = getOrderRemainingToShip(detailOrder, shipments);
          const gridMap = new Map(detailOrder.lines.map((l) => [makeVariantKey(l.color, l.size), l.orderedPairs]));
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg bg-chalk-50 p-3 dark:bg-ink-900">
                  <div className="text-[10px] font-bold uppercase text-chalk-500">Ordered Pairs</div>
                  <div className="mt-1 font-mono text-lg font-extrabold">{formatNumber(totals.grandTotal)}</div>
                </div>
                <div className="rounded-lg bg-chalk-50 p-3 dark:bg-ink-900">
                  <div className="text-[10px] font-bold uppercase text-chalk-500">Shipped</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-emerald-600">{formatNumber(shipped)}</div>
                </div>
                <div className="rounded-lg bg-chalk-50 p-3 dark:bg-ink-900">
                  <div className="text-[10px] font-bold uppercase text-chalk-500">Remaining</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-coral-600">{formatNumber(remaining)}</div>
                </div>
                <div className="rounded-lg bg-chalk-50 p-3 dark:bg-ink-900">
                  <div className="text-[10px] font-bold uppercase text-chalk-500">Order Value</div>
                  <div className="mt-1 font-mono text-lg font-extrabold">{formatInrCompact(totals.grandValue)}</div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-chalk-200 dark:border-zinc-700">
                <table className="w-full text-center text-xs">
                  <thead>
                    <tr className="bg-ink-900 text-white">
                      <th className="px-3 py-2 text-left">Colour</th>
                      {totals.sizes.map((sz) => (
                        <th key={sz} className="px-2.5 py-2 font-mono">{sz}</th>
                      ))}
                      <th className="px-3 py-2 text-right">Row Total</th>
                      <th className="px-3 py-2 text-right">Value (INR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-chalk-200 dark:divide-zinc-700">
                    {totals.colors.map((c) => (
                      <tr key={c} className="bg-white dark:bg-ink-850">
                        <td className="px-3 py-2 text-left font-semibold whitespace-nowrap">{c}</td>
                        {totals.sizes.map((sz) => (
                          <td key={sz} className="px-2.5 py-2 font-mono tabular-nums">
                            {gridMap.get(makeVariantKey(c, sz)) ?? 0}
                          </td>
                        ))}
                        <td className="px-3 py-2 text-right font-mono font-bold">{totals.byColor[c]}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatInr(totals.byColorValue[c])}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-chalk-100 font-bold dark:bg-ink-900">
                      <td className="px-3 py-2 text-left">Col Total</td>
                      {totals.sizes.map((sz) => (
                        <td key={sz} className="px-2.5 py-2 font-mono">{totals.bySize[sz]}</td>
                      ))}
                      <td className="px-3 py-2 text-right font-mono text-coral-600">{totals.grandTotal}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatInr(totals.grandValue)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {detailOrder.notes && (
                <p className="text-xs text-chalk-600 dark:text-zinc-400">{detailOrder.notes}</p>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Create Order Matrix Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Accept Buyer Order Matrix"
        subtitle="Only style revisions with an Approved sample record appear below."
        maxWidth="4xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveOrder}>
              Confirm Order ({formatNumber(liveTotals.grandTotal)} prs)
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveOrder} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Order Number (PO)" required>
              <input value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Approved Style" required>
              <select
                value={selectedStyleId}
                onChange={(e) => {
                  setSelectedStyleId(e.target.value);
                  initMatrixForStyle(e.target.value, 10);
                }}
                className={inputClass}
              >
                {eligibleStyles.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.styleCode} ({st.approvedRevision ?? 'Approved'})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Unit Price (INR / pair)" required>
              <input
                type="number"
                min={0}
                value={unitPriceInr}
                onChange={(e) => setUnitPriceInr(Number(e.target.value))}
                className={inputClass}
              />
            </Field>
            <Field label="Target Ship Date" required>
              <input type="date" value={targetShipDate} onChange={(e) => setTargetShipDate(e.target.value)} className={inputClass} />
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-chalk-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={requiredSizeRatio}
                onChange={(e) => setRequiredSizeRatio(e.target.checked)}
                className="accent-coral-500"
              />
              Validate against locked size ratio
            </label>
            {selectedStyle && (
              <div className="flex items-center gap-2">
                {requiredSizeRatio && (
                  ratioOk ? (
                    <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Ratio aligned
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-semibold text-amber-700">
                      <AlertTriangle className="h-3.5 w-3.5" /> Ratio mismatch
                    </span>
                  )
                )}
                <Button variant="outline" size="sm" onClick={() => initMatrixForStyle(selectedStyle.id, 10)}>
                  <Lock className="h-3 w-3" /> Fill 10× Ratio
                </Button>
              </div>
            )}
          </div>

          {selectedStyle && (
            <div className="overflow-x-auto rounded-lg border border-chalk-200 dark:border-zinc-700">
              <table className="w-full text-center text-xs">
                <thead>
                  <tr className="bg-ink-900 text-white">
                    <th className="px-3 py-2 text-left">Colour</th>
                    {selectedStyle.sizes.map((sz) => (
                      <th key={sz} className="px-2 py-2 font-mono">
                        {sz}
                        <div className="text-[10px] text-coral-300 font-normal">r:{selectedStyle.sizeRatio[sz] ?? 1}</div>
                      </th>
                    ))}
                    <th className="px-3 py-2 text-right">Row Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-chalk-200 dark:divide-zinc-700">
                  {selectedStyle.colors.map((c) => (
                    <tr key={c} className="bg-white dark:bg-ink-850">
                      <td className="px-3 py-2 text-left font-semibold whitespace-nowrap">{c}</td>
                      {selectedStyle.sizes.map((sz) => {
                        const key = makeVariantKey(c, sz);
                        return (
                          <td key={sz} className="px-1.5 py-1.5">
                            <input
                              type="number"
                              min={0}
                              value={matrixQty[key] ?? 0}
                              onChange={(e) =>
                                setMatrixQty((prev) => ({
                                  ...prev,
                                  [key]: Math.max(0, Math.round(Number(e.target.value))),
                                }))
                              }
                              className="w-14 rounded border border-chalk-300 bg-white px-1 py-1 text-center font-mono text-xs dark:border-zinc-600 dark:bg-ink-900"
                            />
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-right font-mono font-bold">
                        {liveTotals.byColor[c] ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-chalk-100 font-bold dark:bg-ink-900">
                    <td className="px-3 py-2 text-left">Col Total</td>
                    {selectedStyle.sizes.map((sz) => (
                      <td key={sz} className="px-2 py-2 font-mono">{liveTotals.bySize[sz] ?? 0}</td>
                    ))}
                    <td className="px-3 py-2 text-right font-mono text-coral-600">
                      {liveTotals.grandTotal} ({formatInrCompact(liveTotals.grandValue)})
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          <Field label="Order Notes">
            <input value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} placeholder="Optional buyer packing or dispatch note..." className={inputClass} />
          </Field>
        </form>
      </Modal>
    </div>
  );
};
