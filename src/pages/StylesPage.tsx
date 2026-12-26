import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Plus,
  LayoutGrid,
  Table2,
  Search,
  Copy,
  Archive,
  RotateCcw,
  Eye,
  Edit3,
  Download,
  Lock,
  Footprints,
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
import { SIZE_PRESETS, makeVariantKey } from '@/lib/rules';
import { formatDateShort, formatInr } from '@/lib/format';
import { exportToCsv, exportToExcel } from '@/lib/exports';
import { SizeSystem, StyleRecord } from '@/types/domain';
import { styleSchema } from '@/lib/validation';

const SWATCH_CHOICES = ['#1F1F23', '#FF5A3C', '#6E3B2B', '#2C4257', '#52606D', '#D08C60', '#3B3632', '#121214'];

export const StylesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const styles = useAppStore((s) => s.styles);
  const buyers = useAppStore((s) => s.buyers);
  const samples = useAppStore((s) => s.samples);
  const orders = useAppStore((s) => s.orders);
  const settings = useAppStore((s) => s.settings);
  const activeRole = useAppStore((s) => s.activeRole);
  const addStyle = useAppStore((s) => s.addStyle);
  const updateStyle = useAppStore((s) => s.updateStyle);
  const duplicateStyle = useAppStore((s) => s.duplicateStyle);
  const toggleArchiveStyle = useAppStore((s) => s.toggleArchiveStyle);
  const pushToast = useAppStore((s) => s.pushToast);

  const perms = ROLE_DEFINITIONS[activeRole].permissions;

  const [view, setView] = useState<'cards' | 'table'>('cards');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [buyerFilter, setBuyerFilter] = useState<string>('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StyleRecord | null>(null);

  // Form state
  const [styleCode, setStyleCode] = useState('');
  const [styleName, setStyleName] = useState('');
  const [buyerId, setBuyerId] = useState(buyers[0]?.id ?? '');
  const [productType, setProductType] = useState(settings.productTypes[0] ?? 'Formal Derby');
  const [season, setSeason] = useState('SS27');
  const [sizeSystem, setSizeSystem] = useState<SizeSystem>('UK');
  const [sizes, setSizes] = useState<string[]>(['6', '7', '8', '9', '10']);
  const [colorsText, setColorsText] = useState('Obsidian Black, Coral Trim');
  const [sizeRatio, setSizeRatio] = useState<Record<string, number>>({ '6': 1, '7': 2, '8': 3, '9': 2, '10': 1 });
  const [targetPriceInr, setTargetPriceInr] = useState(1400);
  const [materialSpecNote, setMaterialSpecNote] = useState('');
  const [revision, setRevision] = useState('Rev 1');
  const [revisionNote, setRevisionNote] = useState('');
  const [swatchHex, setSwatchHex] = useState('#FF5A3C');
  const [sampleImageUrl, setSampleImageUrl] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const id = searchParams.get('id');
    if (id) setDetailId(id);
    if (searchParams.get('new') === '1' && perms.canCreateStyle) {
      openCreate();
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return styles.filter((st) => {
      if (!showArchived && st.archived) return false;
      if (showArchived && !st.archived) return false;
      if (statusFilter !== 'ALL' && st.status !== statusFilter) return false;
      if (buyerFilter !== 'ALL' && st.buyerId !== buyerFilter) return false;
      if (q) {
        const buyerName = buyers.find((b) => b.id === st.buyerId)?.name.toLowerCase() ?? '';
        const match =
          st.styleCode.toLowerCase().includes(q) ||
          st.styleName.toLowerCase().includes(q) ||
          st.productType.toLowerCase().includes(q) ||
          buyerName.includes(q) ||
          st.colors.some((c) => c.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [styles, buyers, search, statusFilter, buyerFilter, showArchived]);

  const detailStyle = useMemo(() => styles.find((s) => s.id === detailId) ?? null, [styles, detailId]);

  function openCreate() {
    setEditing(null);
    setStyleCode('');
    setStyleName('');
    setBuyerId(buyers[0]?.id ?? '');
    setProductType(settings.productTypes[0] ?? 'Formal Derby');
    setSeason('SS27');
    setSizeSystem('UK');
    setSizes(['6', '7', '8', '9', '10']);
    setColorsText('Obsidian Black, Coral Trim');
    setSizeRatio({ '6': 1, '7': 2, '8': 3, '9': 2, '10': 1 });
    setTargetPriceInr(1400);
    setMaterialSpecNote('');
    setRevision('Rev 1');
    setRevisionNote('');
    setSwatchHex('#FF5A3C');
    setSampleImageUrl('');
    setFormErrors({});
    setFormOpen(true);
  }

  function openEdit(st: StyleRecord) {
    setEditing(st);
    setStyleCode(st.styleCode);
    setStyleName(st.styleName);
    setBuyerId(st.buyerId);
    setProductType(st.productType);
    setSeason(st.season);
    setSizeSystem(st.sizeSystem);
    setSizes([...st.sizes]);
    setColorsText(st.colors.join(', '));
    setSizeRatio({ ...st.sizeRatio });
    setTargetPriceInr(st.targetPriceInr);
    setMaterialSpecNote(st.materialSpecNote);
    setRevision(st.revision);
    setRevisionNote('');
    setSwatchHex(st.swatchHex);
    setSampleImageUrl(st.sampleImageUrl ?? '');
    setFormErrors({});
    setFormOpen(true);
  }

  function toggleSizeChip(sz: string) {
    setSizes((prev) => {
      if (prev.includes(sz)) {
        return prev.filter((x) => x !== sz);
      }
      setSizeRatio((r) => ({ ...r, [sz]: r[sz] ?? 1 }));
      return [...prev, sz].sort((a, b) => Number(a) - Number(b));
    });
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const colors = colorsText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const parsed = styleSchema.safeParse({
      styleCode,
      styleName,
      buyerId,
      productType,
      season,
      sizeSystem,
      colors,
      sizes,
      targetPriceInr: Number(targetPriceInr),
      materialSpecNote,
      revision,
      swatchHex,
      active: true,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0])] = issue.message;
      }
      setFormErrors(errs);
      return;
    }

    const ratioPayload: Record<string, number> = {};
    for (const sz of sizes) {
      ratioPayload[sz] = Math.max(0, Math.round(Number(sizeRatio[sz] ?? 1)));
    }

    if (editing) {
      const res = updateStyle(
        editing.id,
        {
          styleCode: parsed.data.styleCode,
          styleName: parsed.data.styleName,
          buyerId: parsed.data.buyerId,
          productType: parsed.data.productType,
          season: parsed.data.season,
          sizeSystem: parsed.data.sizeSystem,
          colors: parsed.data.colors,
          sizes: parsed.data.sizes,
          sizeRatio: ratioPayload,
          targetPriceInr: parsed.data.targetPriceInr,
          materialSpecNote: parsed.data.materialSpecNote,
          revision: parsed.data.revision,
          swatchHex: parsed.data.swatchHex,
          sampleImageUrl: sampleImageUrl || undefined,
        },
        revisionNote || undefined,
      );
      if (!res.ok) {
        setFormErrors({ styleCode: res.error ?? 'Failed to update style' });
        return;
      }
      pushToast({ type: 'success', title: 'Style Updated', message: `${parsed.data.styleCode} saved.` });
    } else {
      const res = addStyle({
        styleCode: parsed.data.styleCode,
        styleName: parsed.data.styleName,
        buyerId: parsed.data.buyerId,
        productType: parsed.data.productType,
        season: parsed.data.season,
        sizeSystem: parsed.data.sizeSystem,
        colors: parsed.data.colors,
        sizes: parsed.data.sizes,
        sizeRatio: ratioPayload,
        targetPriceInr: parsed.data.targetPriceInr,
        materialSpecNote: parsed.data.materialSpecNote,
        revision: parsed.data.revision,
        swatchHex: parsed.data.swatchHex,
        sampleImageUrl: sampleImageUrl || undefined,
        active: true,
      });
      if (!res.ok) {
        setFormErrors({ styleCode: res.error ?? 'Failed to create style' });
        return;
      }
      pushToast({ type: 'success', title: 'Style Created', message: `${parsed.data.styleCode} added to matrix catalog.` });
    }
    setFormOpen(false);
  }

  function handleExport(kind: 'csv' | 'xlsx') {
    const rows = filtered.map((st) => ({
      'Ref ID': st.refId,
      'Style Code': st.styleCode,
      'Style Name': st.styleName,
      Buyer: buyers.find((b) => b.id === st.buyerId)?.name ?? st.buyerId,
      'Product Type': st.productType,
      'Size System': st.sizeSystem,
      Sizes: st.sizes.join(', '),
      Colours: st.colors.join(', '),
      'Target Price (INR)': st.targetPriceInr,
      Revision: st.revision,
      'Approved Rev': st.approvedRevision ?? '—',
      Status: st.status,
      Updated: formatDateShort(st.updatedAt),
    }));
    if (kind === 'csv') exportToCsv('leo-footwearpro-styles', rows);
    else exportToExcel('leo-footwearpro-styles', 'Styles', rows);
    pushToast({ type: 'info', title: `Exported ${kind.toUpperCase()}`, message: `${rows.length} style records exported.` });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Styles & Size Matrices"
        subtitle="Manage buyer styles, colour/size SKU matrices, default pack ratios, and approved revision snapshots."
        badge={`${filtered.length} Styles`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
            {perms.canCreateStyle && (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> New Style
              </Button>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <Card className="p-3">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-chalk-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by style code, buyer, colour..."
                className="w-full rounded-lg border border-chalk-300 bg-white py-1.5 pl-8 pr-3 text-xs text-ink-900 focus:border-coral-500 focus:outline-none dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
              />
            </div>
            <select
              value={buyerFilter}
              onChange={(e) => setBuyerFilter(e.target.value)}
              className="rounded-lg border border-chalk-300 bg-white px-2.5 py-1.5 text-xs text-ink-900 dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
            >
              <option value="ALL">All Buyers</option>
              {buyers.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-chalk-300 bg-white px-2.5 py-1.5 text-xs text-ink-900 dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="In Sampling">In Sampling</option>
              <option value="Approved">Approved</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs text-chalk-600 dark:text-zinc-400 cursor-pointer ml-1">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded border-chalk-300 accent-coral-500"
              />
              Archived
            </label>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-chalk-200 bg-chalk-100 p-0.5 dark:border-zinc-700 dark:bg-ink-900">
            <button
              type="button"
              onClick={() => setView('cards')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                view === 'cards' ? 'bg-white text-ink-900 shadow-xs dark:bg-zinc-800 dark:text-white' : 'text-chalk-500'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Cards
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                view === 'table' ? 'bg-white text-ink-900 shadow-xs dark:bg-zinc-800 dark:text-white' : 'text-chalk-500'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" /> Table
            </button>
          </div>
        </div>
      </Card>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Footprints className="h-5 w-5" />}
          title="No matching styles"
          description="Try clearing your filters or register a new footwear style and size matrix."
          action={
            perms.canCreateStyle && (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Create Style
              </Button>
            )
          }
        />
      ) : view === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((st) => {
            const buyer = buyers.find((b) => b.id === st.buyerId);
            const skuCount = Object.keys(st.skuMatrix).length;
            return (
              <Card key={st.id} className="flex flex-col overflow-hidden hover:border-coral-400 transition-colors">
                <div className="relative h-24 flex items-end justify-between p-3.5" style={{ backgroundColor: st.swatchHex }}>
                  {st.sampleImageUrl && (
                    <img
                      src={st.sampleImageUrl}
                      alt={st.styleName}
                      className="absolute inset-0 h-full w-full object-cover opacity-80"
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-1.5">
                    <span className="rounded bg-black/65 px-2 py-0.5 font-mono text-[11px] font-bold text-white backdrop-blur-xs">
                      {st.styleCode}
                    </span>
                    <span className="rounded bg-white/90 px-2 py-0.5 text-[10px] font-bold text-ink-900">
                      {st.revision}
                    </span>
                  </div>
                  <div className="relative z-10">
                    <StatusBadge label={st.status} />
                  </div>
                </div>
                <div className="flex-1 p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-ink-900 dark:text-white">{st.styleName}</h3>
                    <p className="text-xs text-chalk-500 dark:text-zinc-400">
                      {buyer?.name ?? st.buyerId} · {st.productType} · {st.season}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-chalk-50 p-2.5 text-center dark:bg-ink-900">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-chalk-500">System</div>
                      <div className="text-xs font-bold text-ink-900 dark:text-white">{st.sizeSystem} ({st.sizes.length})</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-chalk-500">SKUs</div>
                      <div className="font-mono text-xs font-bold text-ink-900 dark:text-white">{skuCount}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-chalk-500">Target</div>
                      <div className="font-mono text-xs font-bold text-coral-600 dark:text-coral-400">{formatInr(st.targetPriceInr)}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {st.colors.map((c) => (
                      <span
                        key={c}
                        className="rounded-md border border-chalk-200 bg-white px-2 py-0.5 text-[10.5px] font-medium text-chalk-700 dark:border-zinc-700 dark:bg-ink-900 dark:text-zinc-300"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                  {st.approvedRevision && (
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <Lock className="h-3 w-3" />
                      Approved snapshot: {st.approvedRevision}
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between border-t border-chalk-200 bg-chalk-50/60 px-3 py-2 dark:border-zinc-800 dark:bg-ink-900/50">
                  <Button variant="ghost" size="sm" onClick={() => setDetailId(st.id)}>
                    <Eye className="h-3.5 w-3.5" /> Matrix
                  </Button>
                  <div className="flex items-center gap-1">
                    {perms.canEditStyle && (
                      <Button variant="ghost" size="sm" onClick={() => openEdit(st)} title="Edit style">
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {perms.canCreateStyle && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const res = duplicateStyle(st.id);
                          if (res.ok) pushToast({ type: 'success', title: 'Style Duplicated' });
                        }}
                        title="Duplicate style"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {perms.canArchive && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          toggleArchiveStyle(st.id);
                          pushToast({ type: 'info', title: st.archived ? 'Style Restored' : 'Style Archived' });
                        }}
                        title={st.archived ? 'Restore' : 'Archive'}
                      >
                        {st.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-chalk-200 bg-chalk-50 text-[11px] font-bold uppercase tracking-wider text-chalk-500 dark:border-zinc-800 dark:bg-ink-900 dark:text-zinc-400">
                  <th className="px-4 py-2.5">Style Code</th>
                  <th className="px-4 py-2.5">Buyer</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Colours</th>
                  <th className="px-4 py-2.5">Sizes</th>
                  <th className="px-4 py-2.5 text-right">Target</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Updated</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
                {filtered.map((st) => {
                  const buyer = buyers.find((b) => b.id === st.buyerId);
                  return (
                    <tr key={st.id} className="hover:bg-chalk-50 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-bold text-ink-900 dark:text-white">{st.styleCode}</div>
                        <div className="text-[11px] text-chalk-500">{st.styleName} · {st.revision}</div>
                      </td>
                      <td className="px-4 py-2.5 text-chalk-700 dark:text-zinc-300">{buyer?.name ?? st.buyerId}</td>
                      <td className="px-4 py-2.5">{st.productType}</td>
                      <td className="px-4 py-2.5">{st.colors.join(', ')}</td>
                      <td className="px-4 py-2.5 font-mono">{st.sizeSystem}: {st.sizes.join('-')}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{formatInr(st.targetPriceInr)}</td>
                      <td className="px-4 py-2.5"><StatusBadge label={st.status} /></td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-chalk-500">{formatDateShort(st.updatedAt)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Button variant="ghost" size="sm" onClick={() => setDetailId(st.id)}>View</Button>
                        {perms.canEditStyle && (
                          <Button variant="ghost" size="sm" onClick={() => openEdit(st)}>Edit</Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Detail Modal showing full colour/size SKU matrix + revision history + related records */}
      <Modal
        open={Boolean(detailStyle)}
        onClose={() => {
          setDetailId(null);
          if (searchParams.get('id')) {
            searchParams.delete('id');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        title={detailStyle ? `${detailStyle.styleCode} — ${detailStyle.styleName}` : ''}
        subtitle={
          detailStyle
            ? `${detailStyle.refId} · ${buyers.find((b) => b.id === detailStyle.buyerId)?.name ?? ''} · ${detailStyle.revision}`
            : ''
        }
        maxWidth="4xl"
        footer={
          detailStyle && (
            <>
              <Button variant="outline" size="sm" onClick={() => navigate(`/samples?styleId=${detailStyle.id}`)}>
                Sample Approvals
              </Button>
              {perms.canEditStyle && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    const st = detailStyle;
                    setDetailId(null);
                    openEdit(st);
                  }}
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit Matrix
                </Button>
              )}
            </>
          )
        }
      >
        {detailStyle && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={detailStyle.status} />
              <StatusBadge label={`Size System: ${detailStyle.sizeSystem}`} tone="neutral" />
              <StatusBadge label={`Target: ${formatInr(detailStyle.targetPriceInr)}/pr`} tone="coral" />
              {detailStyle.approvedRevision && (
                <StatusBadge label={`Approved Snapshot: ${detailStyle.approvedRevision}`} tone="success" />
              )}
            </div>

            {detailStyle.materialSpecNote && (
              <div className="rounded-lg border border-chalk-200 bg-chalk-50 p-3 text-xs text-chalk-700 dark:border-zinc-700 dark:bg-ink-900 dark:text-zinc-300">
                <span className="font-bold text-ink-900 dark:text-white">Material Spec Note (Label): </span>
                {detailStyle.materialSpecNote}
              </div>
            )}

            {/* Colour x Size SKU Matrix */}
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-chalk-500">
                Colour × Size SKU Matrix &amp; Default Ratio
              </h3>
              <div className="overflow-x-auto rounded-lg border border-chalk-200 dark:border-zinc-700">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-ink-900 text-white">
                      <th className="px-3 py-2 font-semibold">Colour / Size ({detailStyle.sizeSystem})</th>
                      {detailStyle.sizes.map((sz) => (
                        <th key={sz} className="px-2.5 py-2 text-center font-mono">
                          {sz}
                          <div className="text-[10px] font-normal text-coral-300">
                            ratio {detailStyle.sizeRatio[sz] ?? 1}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-chalk-200 dark:divide-zinc-700">
                    {detailStyle.colors.map((c) => (
                      <tr key={c} className="bg-white dark:bg-ink-850">
                        <td className="px-3 py-2 font-semibold text-ink-900 dark:text-white whitespace-nowrap">{c}</td>
                        {detailStyle.sizes.map((sz) => (
                          <td key={sz} className="px-2 py-2 text-center font-mono text-[10.5px] text-chalk-600 dark:text-zinc-300">
                            {detailStyle.skuMatrix[makeVariantKey(c, sz)] ?? '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Related Records */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-chalk-200 p-3 dark:border-zinc-700">
                <h4 className="mb-2 text-xs font-bold text-ink-900 dark:text-white">Related Samples</h4>
                {samples.filter((sp) => sp.styleId === detailStyle.id).length === 0 ? (
                  <p className="text-xs text-chalk-500">No samples submitted yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {samples
                      .filter((sp) => sp.styleId === detailStyle.id)
                      .map((sp) => (
                        <div key={sp.id} className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold">{sp.refId} ({sp.styleRevision})</span>
                          <StatusBadge label={sp.stage} />
                        </div>
                      ))}
                  </div>
                )}
              </div>
              <div className="rounded-lg border border-chalk-200 p-3 dark:border-zinc-700">
                <h4 className="mb-2 text-xs font-bold text-ink-900 dark:text-white">Linked Buyer Orders</h4>
                {orders.filter((o) => o.styleId === detailStyle.id).length === 0 ? (
                  <p className="text-xs text-chalk-500">No orders placed for this style yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {orders
                      .filter((o) => o.styleId === detailStyle.id)
                      .map((o) => (
                        <div key={o.id} className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold">{o.orderNumber}</span>
                          <StatusBadge label={o.status} />
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>

            {/* Revision History */}
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-chalk-500">Revision History</h3>
              <div className="space-y-2">
                {detailStyle.revisionHistory.map((rev, i) => (
                  <div key={i} className="rounded-lg border border-chalk-200 bg-chalk-50/70 p-2.5 text-xs dark:border-zinc-700 dark:bg-ink-900/50">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-ink-900 dark:text-white">{rev.revision}</span>
                      <span className="font-mono text-[10.5px] text-chalk-500">{formatDateShort(rev.updatedAt)} · {rev.updatedBy}</span>
                    </div>
                    <p className="mt-1 text-chalk-600 dark:text-zinc-400">{rev.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Style Form Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Style: ${editing.styleCode}` : 'Register Style & Size Matrix'}
        subtitle="Colours and sizes automatically generate structured SKU references."
        maxWidth="2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>
              {editing ? 'Save Changes' : 'Create Style'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Style Code" required error={formErrors.styleCode}>
              <input value={styleCode} onChange={(e) => setStyleCode(e.target.value)} placeholder="e.g. FP-LOAF-910" className={inputClass} />
            </Field>
            <Field label="Style Name" required error={formErrors.styleName}>
              <input value={styleName} onChange={(e) => setStyleName(e.target.value)} placeholder="e.g. Madurai Tassel Loafer" className={inputClass} />
            </Field>
            <Field label="Buyer" required error={formErrors.buyerId}>
              <select value={buyerId} onChange={(e) => setBuyerId(e.target.value)} className={inputClass}>
                {buyers.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Product Type" required>
              <select value={productType} onChange={(e) => setProductType(e.target.value)} className={inputClass}>
                {settings.productTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Season" required>
              <input value={season} onChange={(e) => setSeason(e.target.value)} placeholder="SS27" className={inputClass} />
            </Field>
            <Field label="Target Price (INR / pair)" required error={formErrors.targetPriceInr}>
              <input
                type="number"
                min={0}
                value={targetPriceInr}
                onChange={(e) => setTargetPriceInr(Number(e.target.value))}
                className={inputClass}
              />
            </Field>
            <Field label="Size System" required>
              <select
                value={sizeSystem}
                onChange={(e) => {
                  const sys = e.target.value as SizeSystem;
                  setSizeSystem(sys);
                  setSizes(SIZE_PRESETS[sys].slice(0, 5));
                }}
                className={inputClass}
              >
                <option value="UK">UK</option>
                <option value="EU">EU</option>
                <option value="US">US</option>
              </select>
            </Field>
            <Field label="Revision Label" required error={formErrors.revision}>
              <input value={revision} onChange={(e) => setRevision(e.target.value)} placeholder="Rev 1" className={inputClass} />
            </Field>
          </div>

          <Field label="Colours (comma-separated)" required error={formErrors.colors}>
            <input value={colorsText} onChange={(e) => setColorsText(e.target.value)} placeholder="Obsidian Black, Cognac Tan" className={inputClass} />
          </Field>

          <Field label={`Active Sizes (${sizeSystem}) & Default Pack Ratio`} required error={formErrors.sizes}>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {SIZE_PRESETS[sizeSystem].map((sz) => {
                const active = sizes.includes(sz);
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => toggleSizeChip(sz)}
                    className={`rounded-md border px-2.5 py-1 font-mono text-xs font-semibold cursor-pointer ${
                      active
                        ? 'border-coral-500 bg-coral-500 text-white'
                        : 'border-chalk-300 bg-white text-chalk-700 dark:border-zinc-700 dark:bg-ink-900 dark:text-zinc-300'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
            {sizes.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {sizes.map((sz) => (
                  <div key={sz} className="flex items-center gap-1 rounded-lg border border-chalk-200 bg-chalk-50 px-2 py-1 dark:border-zinc-700 dark:bg-ink-900">
                    <span className="font-mono text-[11px] font-bold">{sz}:</span>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={sizeRatio[sz] ?? 1}
                      onChange={(e) => setSizeRatio((r) => ({ ...r, [sz]: Number(e.target.value) }))}
                      className="w-11 rounded border border-chalk-300 bg-white px-1 py-0.5 text-center font-mono text-xs dark:border-zinc-600 dark:bg-ink-850"
                    />
                  </div>
                ))}
              </div>
            )}
          </Field>

          <Field label="Style Card Swatch Colour">
            <div className="flex items-center gap-2 flex-wrap">
              {SWATCH_CHOICES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setSwatchHex(hex)}
                  className={`h-6 w-6 rounded-full border-2 cursor-pointer ${swatchHex === hex ? 'border-coral-500 scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Select swatch ${hex}`}
                />
              ))}
            </div>
          </Field>

          <Field label="Material Specification Note (Manually entered label)">
            <textarea
              rows={2}
              value={materialSpecNote}
              onChange={(e) => setMaterialSpecNote(e.target.value)}
              placeholder="Record buyer-specified upper/lining/sole reference notes..."
              className={inputClass}
            />
          </Field>

          <Field label="Optional Local Sample Image Preview">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setSampleImageUrl(String(reader.result ?? ''));
                reader.readAsDataURL(file);
              }}
              className="text-xs text-chalk-600 dark:text-zinc-400"
            />
          </Field>

          {editing && (
            <Field label="Revision Change Note">
              <input
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                placeholder="Reason for updating this revision..."
                className={inputClass}
              />
            </Field>
          )}
        </form>
      </Modal>
    </div>
  );
};
