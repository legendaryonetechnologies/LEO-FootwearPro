import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  ArrowUpRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Grid3x3,
  ClipboardCheck,
  ShoppingBag,
  Factory,
  PackageCheck,
  Layers,
  Plus,
} from 'lucide-react';
import { Card, StatusBadge, Button, PageHeader } from '@/components/ui/Primitives';
import { useAppStore } from '@/store/useAppStore';
import {
  PRODUCTION_STAGES,
  getOrderTotalPairs,
  getOrderTotalValue,
  getSizeShortages,
} from '@/lib/rules';
import { formatDateShort, formatDateTime, formatInrCompact, formatNumber, isOverdueDate } from '@/lib/format';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const styles = useAppStore((s) => s.styles);
  const samples = useAppStore((s) => s.samples);
  const orders = useAppStore((s) => s.orders);
  const materials = useAppStore((s) => s.materials);
  const productionLogs = useAppStore((s) => s.productionLogs);
  const shipments = useAppStore((s) => s.shipments);
  const activities = useAppStore((s) => s.activities);
  const buyers = useAppStore((s) => s.buyers);
  const settings = useAppStore((s) => s.settings);

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => !o.archived && o.status !== 'Cancelled');
    const orderedPairs = activeOrders.reduce((s, o) => s + getOrderTotalPairs(o), 0);
    const orderValue = activeOrders.reduce((s, o) => s + getOrderTotalValue(o), 0);

    const activeSamples = samples.filter((s) => !s.archived);
    const approvedSamples = activeSamples.filter((s) => s.stage === 'Approved').length;
    const pendingSamples = activeSamples.filter((s) =>
      ['Requested', 'In Review', 'Revision Required'].includes(s.stage),
    );
    const overdueSamples = pendingSamples.filter((s) => isOverdueDate(s.dueDate));

    const activeLogs = productionLogs.filter((l) => !l.archived);
    const rejectedPairs = activeLogs.reduce((s, l) => s + l.rejectedPairs, 0);
    const reworkPairs = activeLogs.reduce((s, l) => s + l.reworkPairs, 0);

    const activeShipments = shipments.filter((s) => !s.archived);
    const packedPairs = activeShipments
      .filter((s) => s.status !== 'On Hold')
      .reduce((s, sh) => s + sh.acceptedPairs, 0);
    const shippedPairs = activeShipments
      .filter((s) => s.status === 'Dispatched' || s.status === 'Delivered')
      .reduce((s, sh) => s + sh.acceptedPairs, 0);

    const shortages = getSizeShortages(orders, shipments);
    const totalShortagePairs = shortages.reduce((s, r) => s + r.shortage, 0);

    const lowMaterials = materials.filter(
      (m) => !m.archived && (m.status === 'Low Stock' || m.status === 'Out of Stock'),
    );

    const stageData = PRODUCTION_STAGES.map((stage) => {
      const stageLogs = activeLogs.filter((l) => l.stage === stage);
      return {
        stage,
        actual: stageLogs.reduce((s, l) => s + l.actualPairs, 0),
        rejected: stageLogs.reduce((s, l) => s + l.rejectedPairs, 0),
      };
    });

    const ordersByStyleMap = new Map<string, number>();
    for (const o of activeOrders) {
      ordersByStyleMap.set(o.styleId, (ordersByStyleMap.get(o.styleId) ?? 0) + getOrderTotalPairs(o));
    }
    const ordersByStyle = Array.from(ordersByStyleMap.entries())
      .map(([styleId, pairs]) => {
        const st = styles.find((x) => x.id === styleId);
        return {
          styleId,
          label: st ? st.styleCode.replace('FP-', '') : styleId,
          name: st?.styleName ?? styleId,
          pairs,
        };
      })
      .sort((a, b) => b.pairs - a.pairs)
      .slice(0, 6);

    return {
      orderedPairs,
      orderValue,
      activeOrderCount: activeOrders.length,
      approvedSamples,
      pendingSamples,
      overdueSamples,
      rejectedPairs,
      reworkPairs,
      packedPairs,
      shippedPairs,
      shortages,
      totalShortagePairs,
      lowMaterials,
      stageData,
      ordersByStyle,
    };
  }, [styles, samples, orders, materials, productionLogs, shipments]);

  const kpis = [
    {
      label: 'Ordered Pairs',
      value: formatNumber(metrics.orderedPairs),
      sub: `${metrics.activeOrderCount} active POs · ${formatInrCompact(metrics.orderValue)}`,
      icon: <ShoppingBag className="h-4 w-4" />,
      tone: 'text-ink-900 dark:text-white',
      route: '/orders',
    },
    {
      label: 'Size Shortages',
      value: formatNumber(metrics.totalShortagePairs),
      sub: `${metrics.shortages.length} variant lines remaining`,
      icon: <AlertTriangle className="h-4 w-4" />,
      tone: metrics.totalShortagePairs > 0 ? 'text-coral-600 dark:text-coral-400' : 'text-emerald-600',
      route: '/orders?tab=shortages',
    },
    {
      label: 'Sample Approvals',
      value: `${metrics.approvedSamples}`,
      sub: `${metrics.pendingSamples.length} pending · ${metrics.overdueSamples.length} overdue`,
      icon: <ClipboardCheck className="h-4 w-4" />,
      tone: 'text-ink-900 dark:text-white',
      route: '/samples',
    },
    {
      label: 'Rejects / Rework',
      value: `${metrics.rejectedPairs} / ${metrics.reworkPairs}`,
      sub: 'Logged across all factory lines',
      icon: <Factory className="h-4 w-4" />,
      tone: metrics.rejectedPairs > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-600',
      route: '/production',
    },
    {
      label: 'Packed / Shipped',
      value: `${formatNumber(metrics.packedPairs)} / ${formatNumber(metrics.shippedPairs)}`,
      sub: 'Accepted pairs in packing & dispatch',
      icon: <PackageCheck className="h-4 w-4" />,
      tone: 'text-emerald-700 dark:text-emerald-400',
      route: '/packing',
    },
  ];

  const isDark = settings.theme === 'dark';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Factory Operations Board"
        subtitle={`${settings.factoryUnit} · ${settings.workingHours}`}
        badge="Live Demo Store"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/styles?new=1')}>
              <Plus className="h-3.5 w-3.5" />
              New Style
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/production?new=1')}>
              <Factory className="h-3.5 w-3.5" />
              Log Output
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate('/packing?new=1')}>
              <PackageCheck className="h-3.5 w-3.5" />
              Pack Cartons
            </Button>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => navigate(kpi.route)}
            className="group rounded-xl border border-chalk-200 bg-white p-4 text-left transition-all hover:border-coral-400 hover:shadow-sm dark:border-zinc-800 dark:bg-ink-850 dark:hover:border-coral-500/70 cursor-pointer"
          >
            <div className="flex items-center justify-between text-chalk-500 dark:text-zinc-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">{kpi.label}</span>
              <span className="text-chalk-400 group-hover:text-coral-500 transition-colors">{kpi.icon}</span>
            </div>
            <div className={`mt-2 text-2xl font-extrabold tracking-tight tabular-nums ${kpi.tone}`}>
              {kpi.value}
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-chalk-500 dark:text-zinc-400">
              <span className="truncate">{kpi.sub}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 group-hover:opacity-100 text-coral-500 transition-opacity" />
            </div>
          </button>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-ink-900 dark:text-white">Orders by Style (Pairs)</h2>
              <p className="text-xs text-chalk-500 dark:text-zinc-400">Click any bar to open the style matrix</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/orders')}>
              View matrix <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.ordersByStyle} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272a' : '#ece8e1'} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: isDark ? '#a1a1aa' : '#665e53' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: isDark ? '#a1a1aa' : '#665e53' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#18181b' : '#ffffff',
                    borderColor: isDark ? '#3f3f46' : '#ddd6cb',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [`${formatNumber(v)} pairs`, 'Ordered']}
                />
                <Bar
                  dataKey="pairs"
                  radius={[6, 6, 0, 0]}
                  cursor="pointer"
                  onClick={(data) => {
                    if (data?.styleId) navigate(`/styles?id=${data.styleId}`);
                  }}
                >
                  {metrics.ordersByStyle.map((_, i) => (
                    <Cell key={i} fill={i === 0 ? '#FF5A3C' : i === 1 ? '#18181B' : isDark ? '#52525b' : '#8c8275'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-ink-900 dark:text-white">Line Output by Stage</h2>
              <p className="text-xs text-chalk-500 dark:text-zinc-400">Actual pairs vs rejected counts</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/production')}>
              Stage board <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.stageData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272a' : '#ece8e1'} vertical={false} />
                <XAxis
                  dataKey="stage"
                  tick={{ fontSize: 10.5, fill: isDark ? '#a1a1aa' : '#665e53' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: isDark ? '#a1a1aa' : '#665e53' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#18181b' : '#ffffff',
                    borderColor: isDark ? '#3f3f46' : '#ddd6cb',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="actual" name="Actual Pairs" fill="#18181B" radius={[5, 5, 0, 0]} />
                <Bar dataKey="rejected" name="Rejected" fill="#FF5A3C" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Working Queues Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Pending Sample Approvals Queue */}
        <Card className="p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-coral-500" />
              <h2 className="text-sm font-bold text-ink-900 dark:text-white">Sample Approval Queue</h2>
            </div>
            <StatusBadge label={`${metrics.pendingSamples.length} Open`} tone="coral" />
          </div>
          {metrics.pendingSamples.length === 0 ? (
            <div className="flex items-center gap-2 py-6 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              All submitted samples are finalized.
            </div>
          ) : (
            <div className="divide-y divide-chalk-100 dark:divide-zinc-800">
              {metrics.pendingSamples.slice(0, 5).map((sp) => {
                const st = styles.find((x) => x.id === sp.styleId);
                const overdue = isOverdueDate(sp.dueDate);
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => navigate(`/samples?id=${sp.id}`)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-chalk-50 px-2 -mx-2 rounded-lg dark:hover:bg-zinc-800/60 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-ink-900 dark:text-white">{sp.refId}</span>
                        <span className="text-xs font-medium text-chalk-600 dark:text-zinc-300 truncate">
                          {st?.styleCode ?? sp.styleId} · {sp.styleRevision}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-chalk-500 dark:text-zinc-400">
                        <Clock className="h-3 w-3" />
                        Due {formatDateShort(sp.dueDate)}
                        {overdue && <span className="font-bold text-rose-600">· Overdue</span>}
                      </div>
                    </div>
                    <StatusBadge label={sp.stage} />
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Material Watchlist */}
        <Card className="p-4 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-coral-500" />
              <h2 className="text-sm font-bold text-ink-900 dark:text-white">Material Alerts</h2>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/materials')}>
              All lots
            </Button>
          </div>
          {metrics.lowMaterials.length === 0 ? (
            <p className="py-6 text-xs text-chalk-500">All material lots are above reorder threshold.</p>
          ) : (
            <div className="space-y-2.5">
              {metrics.lowMaterials.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => navigate(`/materials?id=${m.id}`)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-chalk-200 bg-chalk-50/70 p-2.5 text-left hover:border-coral-400 dark:border-zinc-800 dark:bg-ink-900/60 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-ink-900 dark:text-white">{m.name}</div>
                    <div className="font-mono text-[10.5px] text-chalk-500 dark:text-zinc-400">
                      {m.materialSku} · Lot {m.lotNumber}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-bold text-ink-900 dark:text-white">
                      {m.availableQty} {m.unit}
                    </div>
                    <StatusBadge label={m.status} className="mt-0.5" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Activity */}
        <Card className="p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink-900 dark:text-white">Recent Activity</h2>
            <Grid3x3 className="h-4 w-4 text-chalk-400" />
          </div>
          <div className="space-y-3">
            {activities.slice(0, 5).map((act) => (
              <div key={act.id} className="border-l-2 border-coral-500/50 pl-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-ink-900 dark:text-white">{act.action}</span>
                  <span className="font-mono text-[10px] text-chalk-400">{act.entityRef}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-chalk-600 dark:text-zinc-400 leading-snug">
                  {act.summary}
                </p>
                <p className="mt-0.5 text-[10px] text-chalk-400 dark:text-zinc-500">
                  {act.actorName} · {formatDateTime(act.timestamp)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Upcoming Shipment Deadlines Strip */}
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink-900 dark:text-white">Active Orders &amp; Target Ship Dates</h2>
          <Button variant="outline" size="sm" onClick={() => navigate('/orders')}>
            Open Order Matrix
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-chalk-200 text-[11px] font-bold uppercase tracking-wider text-chalk-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="py-2 pr-4">Order</th>
                <th className="py-2 pr-4">Buyer</th>
                <th className="py-2 pr-4">Style / Rev</th>
                <th className="py-2 pr-4 text-right">Pairs</th>
                <th className="py-2 pr-4 text-right">Value (INR)</th>
                <th className="py-2 pr-4">Target Ship</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
              {orders.filter((o) => !o.archived).slice(0, 6).map((o) => {
                const buyer = buyers.find((b) => b.id === o.buyerId);
                const style = styles.find((st) => st.id === o.styleId);
                const overdue = o.status !== 'Completed' && o.status !== 'Cancelled' && isOverdueDate(o.targetShipDate);
                return (
                  <tr
                    key={o.id}
                    onClick={() => navigate(`/orders?id=${o.id}`)}
                    className="hover:bg-chalk-50 dark:hover:bg-zinc-800/50 cursor-pointer"
                  >
                    <td className="py-2.5 pr-4 font-mono font-semibold text-ink-900 dark:text-white">{o.orderNumber}</td>
                    <td className="py-2.5 pr-4 text-chalk-700 dark:text-zinc-300">{buyer?.name ?? o.buyerId}</td>
                    <td className="py-2.5 pr-4">
                      <span className="font-semibold text-ink-900 dark:text-white">{style?.styleCode ?? o.styleId}</span>{' '}
                      <span className="text-chalk-500 dark:text-zinc-400">({o.styleRevision})</span>
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums font-semibold">{formatNumber(getOrderTotalPairs(o))}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{formatInrCompact(getOrderTotalValue(o))}</td>
                    <td className={`py-2.5 pr-4 font-mono text-[11px] ${overdue ? 'font-bold text-rose-600' : 'text-chalk-600 dark:text-zinc-400'}`}>
                      {formatDateShort(o.targetShipDate)} {overdue ? '· Overdue' : ''}
                    </td>
                    <td className="py-2.5">
                      <StatusBadge label={o.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
