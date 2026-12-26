import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Download, FileText, Truck, CreditCard, PackageCheck } from 'lucide-react';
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
import { getOrderRemainingToPack } from '@/lib/rules';
import { formatDateShort, formatInr, formatNumber, todayIso } from '@/lib/format';
import { exportTableToPdf, exportToCsv } from '@/lib/exports';
import { CartonLine, PackingShipment, ShipmentStatus } from '@/types/domain';

export const PackingPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const shipments = useAppStore((s) => s.shipments);
  const orders = useAppStore((s) => s.orders);
  const buyers = useAppStore((s) => s.buyers);
  const styles = useAppStore((s) => s.styles);
  const settings = useAppStore((s) => s.settings);
  const activeRole = useAppStore((s) => s.activeRole);
  const addShipment = useAppStore((s) => s.addShipment);
  const updateShipment = useAppStore((s) => s.updateShipment);
  const recordShipmentPayment = useAppStore((s) => s.recordShipmentPayment);
  const pushToast = useAppStore((s) => s.pushToast);

  const perms = ROLE_DEFINITIONS[activeRole].permissions;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [detailShipment, setDetailShipment] = useState<PackingShipment | null>(null);
  const [paymentAmount, setPaymentAmount] = useState(50000);

  // Create form
  const [createOpen, setCreateOpen] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [packingListNo, setPackingListNo] = useState('');
  const [cartonNo, setCartonNo] = useState('CTN-039 to CTN-042');
  const [cartonCount, setCartonCount] = useState(4);
  const [dispatchDate, setDispatchDate] = useState(todayIso());
  const [carrierLabel, setCarrierLabel] = useState('Southern Road Freight (Demo)');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [paidAmountInr, setPaidAmountInr] = useState(0);
  const [status, setStatus] = useState<ShipmentStatus>('Packing');
  const [itemQty, setItemQty] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const packableOrders = useMemo(
    () => orders.filter((o) => !o.archived && o.status !== 'Cancelled' && o.status !== 'Draft'),
    [orders],
  );

  useEffect(() => {
    const id = searchParams.get('id');
    if (id) {
      const sh = shipments.find((x) => x.id === id);
      if (sh) setDetailShipment(sh);
    }
    if (searchParams.get('new') === '1' && perms.canPackAndShip) {
      openCreate(searchParams.get('orderId') ?? undefined);
      searchParams.delete('new');
      searchParams.delete('orderId');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  function openCreate(prefillOrderId?: string) {
    const ord = packableOrders.find((o) => o.id === prefillOrderId) ?? packableOrders[0];
    setOrderId(ord?.id ?? '');
    setPackingListNo(`PL-2026-${Math.floor(120 + Math.random() * 800)}`);
    setInvoiceNo(`INV-FP-2026-${Math.floor(60 + Math.random() * 400)}`);
    setCartonNo('CTN-039 to CTN-042');
    setCartonCount(4);
    setDispatchDate(todayIso());
    setCarrierLabel('Southern Road Freight (Demo)');
    setPaidAmountInr(0);
    setStatus('Packing');
    setNotes('');
    setFormError('');
    const init: Record<string, number> = {};
    if (ord) {
      for (const l of ord.lines.slice(0, 4)) {
        init[`${l.color}|${l.size}`] = Math.min(12, l.orderedPairs);
      }
    }
    setItemQty(init);
    setCreateOpen(true);
  }

  const selectedOrder = useMemo(() => packableOrders.find((o) => o.id === orderId) ?? null, [packableOrders, orderId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shipments.filter((sh) => {
      if (sh.archived) return false;
      if (statusFilter !== 'ALL' && sh.status !== statusFilter) return false;
      if (q) {
        const ordNo = orders.find((o) => o.id === sh.orderId)?.orderNumber.toLowerCase() ?? '';
        const bName = buyers.find((b) => b.id === sh.buyerId)?.name.toLowerCase() ?? '';
        if (
          !sh.packingListNo.toLowerCase().includes(q) &&
          !sh.invoiceNo.toLowerCase().includes(q) &&
          !ordNo.includes(q) &&
          !bName.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [shipments, orders, buyers, search, statusFilter]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrder) {
      setFormError('Select an order.');
      return;
    }
    const items: CartonLine[] = [];
    for (const [key, qty] of Object.entries(itemQty)) {
      const n = Math.max(0, Math.round(Number(qty)));
      if (n > 0) {
        const [color, size] = key.split('|');
        items.push({ color, size, pairs: n });
      }
    }
    if (items.length === 0) {
      setFormError('Enter accepted pairs for at least one size/colour.');
      return;
    }
    const res = addShipment({
      packingListNo: packingListNo.trim(),
      orderId: selectedOrder.id,
      cartonNo,
      cartonCount: Math.max(1, Number(cartonCount)),
      items,
      dispatchDate,
      carrierLabel,
      invoiceNo: invoiceNo.trim(),
      invoiceAmountInr: 0, // computed from order line snapshot inside store
      paidAmountInr: Number(paidAmountInr) || 0,
      status,
      simulatedDispatchNote: 'Simulated packing/dispatch record — no live carrier API.',
      notes,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to save packing list');
      return;
    }
    pushToast({ type: 'success', title: 'Packing List Created', message: `${packingListNo} staged.` });
    setCreateOpen(false);
  }

  function handlePdfPackingList(sh: PackingShipment) {
    const ord = orders.find((o) => o.id === sh.orderId);
    const buyer = buyers.find((b) => b.id === sh.buyerId);
    const st = ord ? styles.find((x) => x.id === ord.styleId) : undefined;
    exportTableToPdf({
      title: `Packing List: ${sh.packingListNo}`,
      subtitle: `Order ${ord?.orderNumber ?? sh.orderId}  •  Buyer: ${buyer?.name ?? ''}  •  Style: ${st?.styleCode ?? ''}`,
      filename: `packing-list-${sh.packingListNo}`,
      columns: ['Colour', 'Size', 'Accepted Pairs'],
      rows: sh.items.map((it) => [it.color, it.size, it.pairs]),
      settings,
      summaryLines: [
        `Cartons: ${sh.cartonNo} (${sh.cartonCount} master cartons)`,
        `Total Accepted Pairs: ${sh.acceptedPairs}`,
        `Invoice: ${sh.invoiceNo}  |  Amount: ${formatInr(sh.invoiceAmountInr)}  |  Paid (Demo Entry): ${formatInr(sh.paidAmountInr)}`,
        `Carrier Label: ${sh.carrierLabel}  |  Simulated Dispatch Note: ${sh.simulatedDispatchNote}`,
      ],
    });
    pushToast({ type: 'success', title: 'PDF Packing List Downloaded', message: sh.packingListNo });
  }

  function handleExportCsv() {
    const rows = filtered.map((sh) => ({
      'Packing List': sh.packingListNo,
      Order: orders.find((o) => o.id === sh.orderId)?.orderNumber ?? sh.orderId,
      Buyer: buyers.find((b) => b.id === sh.buyerId)?.name ?? sh.buyerId,
      Cartons: sh.cartonNo,
      'Accepted Pairs': sh.acceptedPairs,
      'Dispatch Date': sh.dispatchDate,
      Invoice: sh.invoiceNo,
      'Invoice Amount (INR)': sh.invoiceAmountInr,
      'Paid (INR)': sh.paidAmountInr,
      'Payment Status': sh.paymentStatus,
      Status: sh.status,
    }));
    exportToCsv('leo-footwearpro-packing', rows);
    pushToast({ type: 'info', title: 'Exported CSV', message: `${rows.length} packing lists exported.` });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Packing & Shipment"
        subtitle="Pack accepted pairs, handle partial shipments, track size-ratio packing lists, and record local demo dispatch/payments."
        badge={`${filtered.length} Lists`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {perms.canPackAndShip && (
              <Button variant="primary" size="sm" onClick={() => openCreate()}>
                <Plus className="h-3.5 w-3.5" /> Pack Cartons
              </Button>
            )}
          </>
        }
      />

      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-chalk-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search packing list, invoice, PO..."
              className="w-full rounded-lg border border-chalk-300 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-chalk-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="Packing">Packing</option>
            <option value="Ready to Dispatch">Ready to Dispatch</option>
            <option value="Dispatched">Dispatched</option>
            <option value="Delivered">Delivered</option>
            <option value="On Hold">On Hold</option>
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<PackageCheck className="h-5 w-5" />}
          title="No packing lists found"
          description="Create a packing list for accepted pairs from an active buyer order."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-chalk-200 bg-chalk-50 text-[11px] font-bold uppercase tracking-wider text-chalk-500 dark:border-zinc-800 dark:bg-ink-900 dark:text-zinc-400">
                  <th className="px-4 py-2.5">Packing List / Invoice</th>
                  <th className="px-4 py-2.5">Order / Buyer</th>
                  <th className="px-4 py-2.5">Cartons</th>
                  <th className="px-4 py-2.5 text-right">Accepted</th>
                  <th className="px-4 py-2.5 text-right">Amount / Paid</th>
                  <th className="px-4 py-2.5">Dispatch</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
                {filtered.map((sh) => {
                  const ord = orders.find((o) => o.id === sh.orderId);
                  const buyer = buyers.find((b) => b.id === sh.buyerId);
                  return (
                    <tr key={sh.id} className="hover:bg-chalk-50 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-ink-900 dark:text-white">{sh.packingListNo}</div>
                        <div className="font-mono text-[10.5px] text-chalk-500">{sh.invoiceNo}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold">{ord?.orderNumber ?? sh.orderId}</div>
                        <div className="text-[11px] text-chalk-500">{buyer?.name ?? sh.buyerId}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        {sh.cartonNo}
                        <div className="text-chalk-400">{sh.cartonCount} boxes</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold">{formatNumber(sh.acceptedPairs)} prs</td>
                      <td className="px-4 py-3 text-right font-mono">
                        <div>{formatInr(sh.invoiceAmountInr)}</div>
                        <div className="text-[10.5px] text-emerald-700 dark:text-emerald-400">
                          Paid: {formatInr(sh.paidAmountInr)} ({sh.paymentStatus})
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">{formatDateShort(sh.dispatchDate)}</td>
                      <td className="px-4 py-3"><StatusBadge label={sh.status} /></td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button variant="ghost" size="sm" onClick={() => setDetailShipment(sh)}>View</Button>
                        <Button variant="ghost" size="sm" onClick={() => handlePdfPackingList(sh)} title="Download PDF Packing List">
                          <FileText className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Detail / Simulated Dispatch / Local Payment Modal */}
      <Modal
        open={Boolean(detailShipment)}
        onClose={() => {
          setDetailShipment(null);
          if (searchParams.get('id')) {
            searchParams.delete('id');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        title={detailShipment ? `Packing List: ${detailShipment.packingListNo}` : ''}
        subtitle={detailShipment ? `Invoice ${detailShipment.invoiceNo} · Simulated Dispatch Record` : ''}
        maxWidth="2xl"
        footer={
          detailShipment && (
            <>
              <Button variant="outline" size="sm" onClick={() => handlePdfPackingList(detailShipment)}>
                <FileText className="h-3.5 w-3.5" /> Export PDF
              </Button>
              {detailShipment.status !== 'Dispatched' && detailShipment.status !== 'Delivered' && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    updateShipment(detailShipment.id, {
                      status: 'Dispatched',
                      simulatedDispatchNote: 'Simulated dispatch recorded manually — no external carrier connected.',
                    });
                    pushToast({ type: 'success', title: 'Simulated Dispatch Recorded', message: detailShipment.packingListNo });
                    setDetailShipment(null);
                  }}
                >
                  <Truck className="h-3.5 w-3.5" /> Mark Dispatched (Demo)
                </Button>
              )}
              {detailShipment.status === 'Dispatched' && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    updateShipment(detailShipment.id, { status: 'Delivered' });
                    pushToast({ type: 'success', title: 'Marked Delivered (Demo)' });
                    setDetailShipment(null);
                  }}
                >
                  Mark Delivered
                </Button>
              )}
            </>
          )
        }
      >
        {detailShipment && (() => {
          const live = shipments.find((x) => x.id === detailShipment.id) ?? detailShipment;
          const balance = Math.max(0, live.invoiceAmountInr - live.paidAmountInr);
          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge label={live.status} />
                <StatusBadge label={`Payment: ${live.paymentStatus}`} />
                <StatusBadge label={`${live.cartonCount} Cartons`} tone="neutral" />
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                <b>Simulated Record:</b> {live.simulatedDispatchNote}
              </div>

              <div className="overflow-x-auto rounded-lg border border-chalk-200 dark:border-zinc-700">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-ink-900 text-white">
                      <th className="px-3 py-2">Colour</th>
                      <th className="px-3 py-2">Size</th>
                      <th className="px-3 py-2 text-right">Accepted Pairs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-chalk-200 dark:divide-zinc-700">
                    {live.items.map((it, i) => (
                      <tr key={i} className="bg-white dark:bg-ink-850">
                        <td className="px-3 py-2 font-medium">{it.color}</td>
                        <td className="px-3 py-2 font-mono">{it.size}</td>
                        <td className="px-3 py-2 text-right font-mono font-bold">{it.pairs}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-chalk-100 font-bold dark:bg-ink-900">
                      <td className="px-3 py-2" colSpan={2}>Total Packed</td>
                      <td className="px-3 py-2 text-right font-mono text-coral-600">{live.acceptedPairs} prs</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="rounded-xl border border-chalk-200 bg-chalk-50/70 p-3.5 space-y-2.5 dark:border-zinc-700 dark:bg-ink-900/60">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-ink-900 dark:text-white">
                    <CreditCard className="h-3.5 w-3.5 text-coral-500" /> Local Payment Entry (Demo)
                  </span>
                  <span className="font-mono font-semibold text-chalk-600 dark:text-zinc-300">
                    Balance: {formatInr(balance)}
                  </span>
                </div>
                {balance > 0 ? (
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={balance}
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(Number(e.target.value))}
                      className={inputClass}
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        const res = recordShipmentPayment(live.id, Number(paymentAmount));
                        pushToast(
                          res.ok
                            ? { type: 'success', title: 'Demo Payment Recorded', message: formatInr(paymentAmount) }
                            : { type: 'error', title: 'Payment Error', message: res.error },
                        );
                      }}
                    >
                      Record Paid
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-emerald-700">Invoice fully paid (demo record).</p>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Create Packing List Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Pack Accepted Pairs & Create Packing List"
        subtitle="Supports partial shipments with automated order balance tracking."
        maxWidth="2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Save Packing List</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Order" required>
              <select
                value={orderId}
                onChange={(e) => {
                  const id = e.target.value;
                  setOrderId(id);
                  setItemQty({});
                }}
                className={inputClass}
              >
                {packableOrders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} (rem: {getOrderRemainingToPack(o, shipments)} prs)
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Packing List No" required>
              <input value={packingListNo} onChange={(e) => setPackingListNo(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Carton Range Label" required>
              <input value={cartonNo} onChange={(e) => setCartonNo(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Master Carton Count">
              <input type="number" min={1} value={cartonCount} onChange={(e) => setCartonCount(Number(e.target.value))} className={inputClass} />
            </Field>
            <Field label="Dispatch Date" required>
              <input type="date" value={dispatchDate} onChange={(e) => setDispatchDate(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Invoice No (Demo)" required>
              <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Carrier Label (Simulated)">
              <input value={carrierLabel} onChange={(e) => setCarrierLabel(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Initial Paid Amount (INR)">
              <input type="number" min={0} value={paidAmountInr} onChange={(e) => setPaidAmountInr(Number(e.target.value))} className={inputClass} />
            </Field>
          </div>

          {selectedOrder && (
            <div className="max-h-56 overflow-y-auto rounded-lg border border-chalk-200 dark:border-zinc-700">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-ink-900 text-white">
                  <tr>
                    <th className="px-3 py-2">Colour / Size</th>
                    <th className="px-3 py-2 text-right">Ordered</th>
                    <th className="px-3 py-2 text-right">Pack Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-chalk-200 dark:divide-zinc-700">
                  {selectedOrder.lines.map((l) => {
                    const key = `${l.color}|${l.size}`;
                    return (
                      <tr key={l.id} className="bg-white dark:bg-ink-850">
                        <td className="px-3 py-1.5 font-medium">
                          {l.color} · <span className="font-mono font-bold">Size {l.size}</span>
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono text-chalk-500">{l.orderedPairs}</td>
                        <td className="px-3 py-1.5 text-right">
                          <input
                            type="number"
                            min={0}
                            value={itemQty[key] ?? 0}
                            onChange={(e) => setItemQty((p) => ({ ...p, [key]: Number(e.target.value) }))}
                            className="w-16 rounded border border-chalk-300 bg-white px-2 py-1 text-right font-mono text-xs dark:border-zinc-600 dark:bg-ink-900"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <Field label="Packing Notes">
            <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </Field>
        </form>
      </Modal>
    </div>
  );
};
