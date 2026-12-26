import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Kanban, Table2, Download, AlertTriangle, Factory } from 'lucide-react';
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
import { PRODUCTION_STAGES, checkStageOverflow } from '@/lib/rules';
import { formatDateShort, formatNumber, todayIso } from '@/lib/format';
import { exportToCsv } from '@/lib/exports';
import { ProductionStage } from '@/types/domain';
import { productionLogSchema } from '@/lib/validation';

export const ProductionPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const productionLogs = useAppStore((s) => s.productionLogs);
  const orders = useAppStore((s) => s.orders);
  const styles = useAppStore((s) => s.styles);
  const settings = useAppStore((s) => s.settings);
  const activeRole = useAppStore((s) => s.activeRole);
  const addProductionLog = useAppStore((s) => s.addProductionLog);
  const pushToast = useAppStore((s) => s.pushToast);

  const perms = ROLE_DEFINITIONS[activeRole].permissions;

  const [view, setView] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState(searchParams.get('orderId') ?? 'ALL');
  const [stageFilter, setStageFilter] = useState('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [stage, setStage] = useState<ProductionStage>('Cutting');
  const [plannedPairs, setPlannedPairs] = useState(20);
  const [actualPairs, setActualPairs] = useState(20);
  const [rejectedPairs, setRejectedPairs] = useState(0);
  const [reworkPairs, setReworkPairs] = useState(0);
  const [operatorLine, setOperatorLine] = useState(settings.productionLines[0] ?? 'Line A — Cutting');
  const [logDate, setLogDate] = useState(todayIso());
  const [qcReviewer, setQcReviewer] = useState(ROLE_DEFINITIONS[activeRole].demoName);
  const [exceptionApproved, setExceptionApproved] = useState(false);
  const [exceptionNote, setExceptionNote] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const activeOrders = useMemo(
    () => orders.filter((o) => !o.archived && o.status !== 'Cancelled' && o.status !== 'Draft'),
    [orders],
  );

  useEffect(() => {
    const oId = searchParams.get('orderId');
    if (oId) setOrderFilter(oId);
    if (searchParams.get('new') === '1' && perms.canLogProduction) {
      openCreate(oId ?? undefined);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  function openCreate(prefillOrderId?: string) {
    const ord = activeOrders.find((o) => o.id === prefillOrderId) ?? activeOrders[0];
    setOrderId(ord?.id ?? '');
    setColor(ord?.lines[0]?.color ?? '');
    setSize(ord?.lines[0]?.size ?? '');
    setStage('Cutting');
    setPlannedPairs(ord?.lines[0]?.orderedPairs ?? 20);
    setActualPairs(ord?.lines[0]?.orderedPairs ?? 20);
    setRejectedPairs(0);
    setReworkPairs(0);
    setOperatorLine(settings.productionLines[0] ?? 'Line A — Cutting');
    setLogDate(todayIso());
    setQcReviewer(ROLE_DEFINITIONS[activeRole].demoName);
    setExceptionApproved(false);
    setExceptionNote('');
    setNotes('');
    setFormError('');
    setCreateOpen(true);
  }

  const selectedOrder = useMemo(() => activeOrders.find((o) => o.id === orderId) ?? null, [activeOrders, orderId]);
  const orderColors = useMemo(
    () => (selectedOrder ? Array.from(new Set(selectedOrder.lines.map((l) => l.color))) : []),
    [selectedOrder],
  );
  const orderSizes = useMemo(
    () => (selectedOrder ? Array.from(new Set(selectedOrder.lines.filter((l) => !color || l.color === color).map((l) => l.size))) : []),
    [selectedOrder, color],
  );

  const overflowCheck = useMemo(() => {
    if (!selectedOrder || !color || !size) return null;
    return checkStageOverflow(productionLogs, selectedOrder, stage, color, size, Number(actualPairs) || 0);
  }, [productionLogs, selectedOrder, stage, color, size, actualPairs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return productionLogs.filter((l) => {
      if (l.archived) return false;
      if (orderFilter !== 'ALL' && l.orderId !== orderFilter) return false;
      if (stageFilter !== 'ALL' && l.stage !== stageFilter) return false;
      if (q) {
        const ordNo = orders.find((o) => o.id === l.orderId)?.orderNumber.toLowerCase() ?? '';
        if (
          !l.refId.toLowerCase().includes(q) &&
          !ordNo.includes(q) &&
          !l.color.toLowerCase().includes(q) &&
          !l.operatorLine.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [productionLogs, orders, search, orderFilter, stageFilter]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    const parsed = productionLogSchema.safeParse({
      orderId,
      color,
      size,
      stage,
      plannedPairs: Number(plannedPairs),
      actualPairs: Number(actualPairs),
      rejectedPairs: Number(rejectedPairs),
      reworkPairs: Number(reworkPairs),
      operatorLine,
      logDate,
      qcReviewer,
      exceptionApproved,
      exceptionNote,
      notes,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Check form fields');
      return;
    }
    const res = addProductionLog(parsed.data);
    if (!res.ok) {
      setFormError(res.error ?? 'Could not save production log');
      return;
    }
    pushToast({
      type: 'success',
      title: `${parsed.data.stage} Output Logged`,
      message: `${parsed.data.actualPairs} pairs recorded for ${parsed.data.color} / ${parsed.data.size}.`,
    });
    setCreateOpen(false);
  }

  function handleExport() {
    const rows = filtered.map((l) => ({
      'Ref ID': l.refId,
      Order: orders.find((o) => o.id === l.orderId)?.orderNumber ?? l.orderId,
      Style: styles.find((st) => st.id === l.styleId)?.styleCode ?? l.styleId,
      Variant: `${l.color} / ${l.size}`,
      Stage: l.stage,
      Planned: l.plannedPairs,
      Actual: l.actualPairs,
      Rejected: l.rejectedPairs,
      Rework: l.reworkPairs,
      Line: l.operatorLine,
      Date: l.logDate,
      Exception: l.exceptionApproved ? 'Yes' : 'No',
    }));
    exportToCsv('leo-footwearpro-production', rows);
    pushToast({ type: 'info', title: 'Exported CSV', message: `${rows.length} production logs exported.` });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Production & QC"
        subtitle="Line-level stage board enforcing prior-stage quantity reconciliation unless a documented exception is approved."
        badge={`${filtered.length} Logs`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {perms.canLogProduction && (
              <Button variant="primary" size="sm" onClick={() => openCreate()}>
                <Plus className="h-3.5 w-3.5" /> Log Stage Output
              </Button>
            )}
          </>
        }
      />

      <Card className="p-3">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-chalk-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search PO, line, colour..."
                className="w-full rounded-lg border border-chalk-300 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
              />
            </div>
            <select
              value={orderFilter}
              onChange={(e) => setOrderFilter(e.target.value)}
              className="rounded-lg border border-chalk-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
            >
              <option value="ALL">All Orders</option>
              {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNumber}</option>)}
            </select>
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="rounded-lg border border-chalk-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
            >
              <option value="ALL">All Stages</option>
              {PRODUCTION_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-chalk-200 bg-chalk-100 p-0.5 dark:border-zinc-700 dark:bg-ink-900">
            <button
              type="button"
              onClick={() => setView('board')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                view === 'board' ? 'bg-white text-ink-900 shadow-xs dark:bg-zinc-800 dark:text-white' : 'text-chalk-500'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" /> Stage Board
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                view === 'table' ? 'bg-white text-ink-900 shadow-xs dark:bg-zinc-800 dark:text-white' : 'text-chalk-500'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" /> Log Table
            </button>
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Factory className="h-5 w-5" />}
          title="No production records"
          description="Log stage output by order variant to track progress and QC rejects."
        />
      ) : view === 'board' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          {PRODUCTION_STAGES.map((st) => {
            const logs = filtered.filter((l) => l.stage === st);
            const totalActual = logs.reduce((s, l) => s + l.actualPairs, 0);
            const totalRej = logs.reduce((s, l) => s + l.rejectedPairs, 0);
            return (
              <div key={st} className="rounded-xl border border-chalk-200 bg-chalk-50/80 p-2.5 dark:border-zinc-800 dark:bg-ink-900/50">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-ink-900 dark:text-white">{st}</span>
                  <span className="font-mono text-[11px] font-bold text-coral-600 dark:text-coral-400">
                    {formatNumber(totalActual)} prs
                  </span>
                </div>
                {totalRej > 0 && (
                  <div className="mb-2 rounded bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                    {totalRej} rejected pairs flagged
                  </div>
                )}
                <div className="space-y-2">
                  {logs.map((l) => {
                    const ord = orders.find((o) => o.id === l.orderId);
                    return (
                      <div key={l.id} className="rounded-lg border border-chalk-200 bg-white p-2.5 text-xs shadow-2xs dark:border-zinc-700 dark:bg-ink-850">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-bold text-ink-900 dark:text-white">{ord?.orderNumber ?? l.orderId}</span>
                          {l.exceptionApproved && <StatusBadge label="Exception" tone="warning" />}
                        </div>
                        <div className="mt-1 text-[11px] text-chalk-600 dark:text-zinc-300">
                          {l.color} · <span className="font-mono font-semibold">Size {l.size}</span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between font-mono text-[11px]">
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">{l.actualPairs} act</span>
                          <span className={l.rejectedPairs > 0 ? 'text-rose-600 font-bold' : 'text-chalk-400'}>{l.rejectedPairs} rej</span>
                          <span className={l.reworkPairs > 0 ? 'text-amber-600 font-bold' : 'text-chalk-400'}>{l.reworkPairs} rwk</span>
                        </div>
                        <div className="mt-1 text-[10px] text-chalk-400 truncate">
                          {l.operatorLine} · {formatDateShort(l.logDate)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-chalk-200 bg-chalk-50 text-[11px] font-bold uppercase tracking-wider text-chalk-500 dark:border-zinc-800 dark:bg-ink-900 dark:text-zinc-400">
                  <th className="px-4 py-2.5">Ref ID</th>
                  <th className="px-4 py-2.5">Order / Variant</th>
                  <th className="px-4 py-2.5">Stage</th>
                  <th className="px-4 py-2.5 text-right">Plan / Actual</th>
                  <th className="px-4 py-2.5 text-right">Rej / Rwk</th>
                  <th className="px-4 py-2.5">Line</th>
                  <th className="px-4 py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
                {filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-chalk-50 dark:hover:bg-zinc-800/40">
                    <td className="px-4 py-2.5 font-mono font-bold">{l.refId}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-mono font-semibold">{orders.find((o) => o.id === l.orderId)?.orderNumber ?? l.orderId}</div>
                      <div className="text-[11px] text-chalk-500">{l.color} / {l.size}</div>
                    </td>
                    <td className="px-4 py-2.5"><StatusBadge label={l.stage} tone={l.exceptionApproved ? 'warning' : 'neutral'} /></td>
                    <td className="px-4 py-2.5 text-right font-mono">{l.plannedPairs} / <b>{l.actualPairs}</b></td>
                    <td className="px-4 py-2.5 text-right font-mono">{l.rejectedPairs} / {l.reworkPairs}</td>
                    <td className="px-4 py-2.5">{l.operatorLine}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{formatDateShort(l.logDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Log Output Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Line Production & QC"
        subtitle="Later stages validate against net accepted output from the prior stage."
        maxWidth="2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Save Production Log</Button>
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
                  const o = activeOrders.find((x) => x.id === id);
                  if (o?.lines[0]) {
                    setColor(o.lines[0].color);
                    setSize(o.lines[0].size);
                    setPlannedPairs(o.lines[0].orderedPairs);
                    setActualPairs(o.lines[0].orderedPairs);
                  }
                }}
                className={inputClass}
              >
                {activeOrders.map((o) => <option key={o.id} value={o.id}>{o.orderNumber}</option>)}
              </select>
            </Field>
            <Field label="Process Stage Label" required>
              <select value={stage} onChange={(e) => setStage(e.target.value as ProductionStage)} className={inputClass}>
                {PRODUCTION_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </Field>
            <Field label="Colour" required>
              <select value={color} onChange={(e) => setColor(e.target.value)} className={inputClass}>
                {orderColors.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Size" required>
              <select value={size} onChange={(e) => setSize(e.target.value)} className={inputClass}>
                {orderSizes.map((sz) => <option key={sz} value={sz}>{sz}</option>)}
              </select>
            </Field>
            <Field label="Planned Pairs" required>
              <input type="number" min={0} value={plannedPairs} onChange={(e) => setPlannedPairs(Number(e.target.value))} className={inputClass} />
            </Field>
            <Field label="Actual Pairs" required>
              <input type="number" min={0} value={actualPairs} onChange={(e) => setActualPairs(Number(e.target.value))} className={inputClass} />
            </Field>
            <Field label="Rejected Pairs">
              <input type="number" min={0} value={rejectedPairs} onChange={(e) => setRejectedPairs(Number(e.target.value))} className={inputClass} />
            </Field>
            <Field label="Rework Pairs">
              <input type="number" min={0} value={reworkPairs} onChange={(e) => setReworkPairs(Number(e.target.value))} className={inputClass} />
            </Field>
            <Field label="Operator / Line" required>
              <select value={operatorLine} onChange={(e) => setOperatorLine(e.target.value)} className={inputClass}>
                {settings.productionLines.map((ln) => <option key={ln} value={ln}>{ln}</option>)}
              </select>
            </Field>
            <Field label="Log Date" required>
              <input type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} className={inputClass} />
            </Field>
          </div>

          {overflowCheck && !overflowCheck.allowed && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
              <div className="flex items-start gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{overflowCheck.message}</span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exceptionApproved}
                  onChange={(e) => setExceptionApproved(e.target.checked)}
                  className="accent-coral-500"
                />
                Record Documented Exception (supervisor/QC review label)
              </label>
              {exceptionApproved && (
                <input
                  value={exceptionNote}
                  onChange={(e) => setExceptionNote(e.target.value)}
                  placeholder="Required: explain why output exceeds prior stage..."
                  className={inputClass}
                />
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="QC Reviewer Label" required>
              <input value={qcReviewer} onChange={(e) => setQcReviewer(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Line Notes">
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional observation..." className={inputClass} />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
};
