import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Download, FileText, Printer } from 'lucide-react';
import { Button, Card, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { useAppStore } from '@/store/useAppStore';
import {
  PRODUCTION_STAGES,
  getOrderTotalPairs,
  getOrderTotalValue,
  getShippedPairsForOrder,
  getSizeShortages,
} from '@/lib/rules';
import { formatInr, formatInrCompact, formatNumber } from '@/lib/format';
import { exportTableToPdf, exportToCsv, exportToExcel } from '@/lib/exports';

type ReportTab = 'orders' | 'production' | 'shortages' | 'finance';

const PIE_COLORS = ['#FF5A3C', '#18181B', '#059669', '#D97706', '#6366F1', '#8C8275'];

export const ReportsPage: React.FC = () => {
  const [tab, setTab] = useState<ReportTab>('orders');
  const [buyerFilter, setBuyerFilter] = useState('ALL');

  const orders = useAppStore((s) => s.orders);
  const styles = useAppStore((s) => s.styles);
  const buyers = useAppStore((s) => s.buyers);
  const productionLogs = useAppStore((s) => s.productionLogs);
  const shipments = useAppStore((s) => s.shipments);
  const settings = useAppStore((s) => s.settings);
  const pushToast = useAppStore((s) => s.pushToast);

  const isDark = settings.theme === 'dark';

  const scopedOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (o.archived) return false;
        if (buyerFilter !== 'ALL' && o.buyerId !== buyerFilter) return false;
        return true;
      }),
    [orders, buyerFilter],
  );

  const orderStatusData = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of scopedOrders) map.set(o.status, (map.get(o.status) ?? 0) + 1);
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [scopedOrders]);

  const stageSummary = useMemo(() => {
    return PRODUCTION_STAGES.map((stage) => {
      const logs = productionLogs.filter((l) => !l.archived && l.stage === stage);
      const actual = logs.reduce((s, l) => s + l.actualPairs, 0);
      const rejected = logs.reduce((s, l) => s + l.rejectedPairs, 0);
      const rework = logs.reduce((s, l) => s + l.reworkPairs, 0);
      return { stage, actual, rejected, rework };
    });
  }, [productionLogs]);

  const shortageRows = useMemo(() => getSizeShortages(scopedOrders, shipments), [scopedOrders, shipments]);

  const financeSummary = useMemo(() => {
    const activeSh = shipments.filter((sh) => !sh.archived && (buyerFilter === 'ALL' || sh.buyerId === buyerFilter));
    const invoiced = activeSh.reduce((s, sh) => s + sh.invoiceAmountInr, 0);
    const paid = activeSh.reduce((s, sh) => s + sh.paidAmountInr, 0);
    return {
      rows: activeSh,
      invoiced,
      paid,
      outstanding: Math.max(0, invoiced - paid),
    };
  }, [shipments, buyerFilter]);

  function handleExport(kind: 'csv' | 'xlsx' | 'pdf') {
    if (tab === 'orders') {
      const cols = ['Order No', 'Buyer', 'Style', 'Ordered Pairs', 'Shipped Pairs', 'Value (INR)', 'Status'];
      const rows = scopedOrders.map((o) => [
        o.orderNumber,
        buyers.find((b) => b.id === o.buyerId)?.name ?? o.buyerId,
        styles.find((st) => st.id === o.styleId)?.styleCode ?? o.styleId,
        getOrderTotalPairs(o),
        getShippedPairsForOrder(shipments, o.id),
        getOrderTotalValue(o),
        o.status,
      ]);
      if (kind === 'pdf') {
        exportTableToPdf({ title: 'Orders Summary Report', filename: 'leo-orders-report', columns: cols, rows, settings });
      } else {
        const objs = rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])));
        if (kind === 'csv') exportToCsv('leo-orders-report', objs);
        else exportToExcel('leo-orders-report', 'Orders', objs);
      }
    } else if (tab === 'production') {
      const cols = ['Stage', 'Actual Pairs', 'Rejected', 'Rework'];
      const rows = stageSummary.map((r) => [r.stage, r.actual, r.rejected, r.rework]);
      if (kind === 'pdf') {
        exportTableToPdf({ title: 'Production Output by Stage', filename: 'leo-production-report', columns: cols, rows, settings });
      } else {
        const objs = rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])));
        if (kind === 'csv') exportToCsv('leo-production-report', objs);
        else exportToExcel('leo-production-report', 'Production', objs);
      }
    } else if (tab === 'shortages') {
      const cols = ['Order', 'Colour', 'Size', 'Ordered', 'Packed', 'Shortage'];
      const rows = shortageRows.map((r) => [r.orderNumber, r.color, r.size, r.ordered, r.packed, r.shortage]);
      if (kind === 'pdf') {
        exportTableToPdf({ title: 'Size Shortage Report', filename: 'leo-shortage-report', columns: cols, rows, settings });
      } else {
        const objs = rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])));
        if (kind === 'csv') exportToCsv('leo-shortage-report', objs);
        else exportToExcel('leo-shortage-report', 'Shortages', objs);
      }
    } else {
      const cols = ['Packing List', 'Invoice No', 'Buyer', 'Amount (INR)', 'Paid (INR)', 'Status'];
      const rows = financeSummary.rows.map((sh) => [
        sh.packingListNo,
        sh.invoiceNo,
        buyers.find((b) => b.id === sh.buyerId)?.name ?? sh.buyerId,
        sh.invoiceAmountInr,
        sh.paidAmountInr,
        sh.paymentStatus,
      ]);
      if (kind === 'pdf') {
        exportTableToPdf({
          title: 'Local Invoice & Payment Summary (Demo)',
          filename: 'leo-finance-report',
          columns: cols,
          rows,
          settings,
          summaryLines: [
            `Total Invoiced: ${formatInr(financeSummary.invoiced)}`,
            `Total Paid (Demo): ${formatInr(financeSummary.paid)}`,
            `Outstanding Balance: ${formatInr(financeSummary.outstanding)}`,
          ],
        });
      } else {
        const objs = rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])));
        if (kind === 'csv') exportToCsv('leo-finance-report', objs);
        else exportToExcel('leo-finance-report', 'Finance', objs);
      }
    }
    pushToast({ type: 'success', title: `Exported ${kind.toUpperCase()}`, message: `Report generated from live store.` });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Computed directly from persisted demo records. All currency figures are INR demonstration values."
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('pdf')}>
              <FileText className="h-3.5 w-3.5" /> PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          </div>
        }
      />

      <Card className="p-3 no-print">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-chalk-200 bg-chalk-100 p-0.5 dark:border-zinc-700 dark:bg-ink-900">
            {([
              ['orders', 'Orders & Status'],
              ['production', 'Output by Stage'],
              ['shortages', 'Size Shortages'],
              ['finance', 'Invoices (Demo)'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  tab === key ? 'bg-white text-ink-900 shadow-xs dark:bg-zinc-800 dark:text-white' : 'text-chalk-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <select
            value={buyerFilter}
            onChange={(e) => setBuyerFilter(e.target.value)}
            className="rounded-lg border border-chalk-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
          >
            <option value="ALL">All Buyers</option>
            {buyers.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
      </Card>

      {tab === 'orders' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="p-4 lg:col-span-4">
            <h3 className="mb-2 text-sm font-bold text-ink-900 dark:text-white">Orders by Status</h3>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={orderStatusData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={86} paddingAngle={3}>
                    {orderStatusData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {orderStatusData.map((d, i) => (
                <span key={d.name} className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                  {d.name}: <b>{d.value}</b>
                </span>
              ))}
            </div>
          </Card>
          <Card className="overflow-hidden lg:col-span-8">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-chalk-200 bg-chalk-50 text-[11px] font-bold uppercase text-chalk-500 dark:border-zinc-800 dark:bg-ink-900">
                    <th className="px-4 py-2.5">Order</th>
                    <th className="px-4 py-2.5">Style</th>
                    <th className="px-4 py-2.5 text-right">Ordered</th>
                    <th className="px-4 py-2.5 text-right">Shipped</th>
                    <th className="px-4 py-2.5 text-right">Value</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
                  {scopedOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-2.5 font-mono font-bold">{o.orderNumber}</td>
                      <td className="px-4 py-2.5">{styles.find((s) => s.id === o.styleId)?.styleCode}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{formatNumber(getOrderTotalPairs(o))}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-emerald-700">{formatNumber(getShippedPairsForOrder(shipments, o.id))}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{formatInrCompact(getOrderTotalValue(o))}</td>
                      <td className="px-4 py-2.5"><StatusBadge label={o.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === 'production' && (
        <Card className="p-4 space-y-4">
          <h3 className="text-sm font-bold text-ink-900 dark:text-white">Actual Output, Rejects &amp; Rework by Stage</h3>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageSummary}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272a' : '#ece8e1'} vertical={false} />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: isDark ? '#a1a1aa' : '#665e53' }} />
                <YAxis tick={{ fontSize: 11, fill: isDark ? '#a1a1aa' : '#665e53' }} />
                <Tooltip />
                <Bar dataKey="actual" name="Actual Pairs" fill="#18181B" radius={[5, 5, 0, 0]} />
                <Bar dataKey="rework" name="Rework" fill="#D97706" radius={[5, 5, 0, 0]} />
                <Bar dataKey="rejected" name="Rejected" fill="#FF5A3C" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {tab === 'shortages' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-chalk-200 bg-chalk-50 text-[11px] font-bold uppercase text-chalk-500 dark:border-zinc-800 dark:bg-ink-900">
                  <th className="px-4 py-2.5">Order</th>
                  <th className="px-4 py-2.5">Colour</th>
                  <th className="px-4 py-2.5">Size</th>
                  <th className="px-4 py-2.5 text-right">Ordered</th>
                  <th className="px-4 py-2.5 text-right">Packed</th>
                  <th className="px-4 py-2.5 text-right text-coral-600">Remaining Shortage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
                {shortageRows.map((r, i) => (
                  <tr key={i}>
                    <td className="px-4 py-2 font-mono font-bold">{r.orderNumber}</td>
                    <td className="px-4 py-2">{r.color}</td>
                    <td className="px-4 py-2 font-mono">{r.size}</td>
                    <td className="px-4 py-2 text-right font-mono">{r.ordered}</td>
                    <td className="px-4 py-2 text-right font-mono">{r.packed}</td>
                    <td className="px-4 py-2 text-right font-mono font-bold text-coral-600">{r.shortage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'finance' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card className="p-4">
              <div className="text-[11px] font-bold uppercase text-chalk-500">Total Invoiced (Demo)</div>
              <div className="mt-1 font-mono text-2xl font-extrabold">{formatInr(financeSummary.invoiced)}</div>
            </Card>
            <Card className="p-4">
              <div className="text-[11px] font-bold uppercase text-chalk-500">Recorded Paid (Demo)</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-700">{formatInr(financeSummary.paid)}</div>
            </Card>
            <Card className="p-4">
              <div className="text-[11px] font-bold uppercase text-chalk-500">Outstanding Balance</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-coral-600">{formatInr(financeSummary.outstanding)}</div>
            </Card>
          </div>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-chalk-200 bg-chalk-50 text-[11px] font-bold uppercase text-chalk-500 dark:border-zinc-800 dark:bg-ink-900">
                    <th className="px-4 py-2.5">Packing List</th>
                    <th className="px-4 py-2.5">Invoice No</th>
                    <th className="px-4 py-2.5">Buyer</th>
                    <th className="px-4 py-2.5 text-right">Amount (INR)</th>
                    <th className="px-4 py-2.5 text-right">Paid (INR)</th>
                    <th className="px-4 py-2.5">Payment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
                  {financeSummary.rows.map((sh) => (
                    <tr key={sh.id}>
                      <td className="px-4 py-2.5 font-mono font-bold">{sh.packingListNo}</td>
                      <td className="px-4 py-2.5 font-mono">{sh.invoiceNo}</td>
                      <td className="px-4 py-2.5">{buyers.find((b) => b.id === sh.buyerId)?.name ?? sh.buyerId}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{formatInr(sh.invoiceAmountInr)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-emerald-700">{formatInr(sh.paidAmountInr)}</td>
                      <td className="px-4 py-2.5"><StatusBadge label={sh.paymentStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
