import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Download, Layers, ArrowRightLeft, Eye } from 'lucide-react';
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
import { formatDateShort, formatInr, formatNumber } from '@/lib/format';
import { exportToCsv, exportToExcel } from '@/lib/exports';
import { MaterialItem, MaterialUnit } from '@/types/domain';
import { materialSchema } from '@/lib/validation';

export const MaterialsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const materials = useAppStore((s) => s.materials);
  const suppliers = useAppStore((s) => s.suppliers);
  const styles = useAppStore((s) => s.styles);
  const orders = useAppStore((s) => s.orders);
  const settings = useAppStore((s) => s.settings);
  const activeRole = useAppStore((s) => s.activeRole);
  const addMaterial = useAppStore((s) => s.addMaterial);
  const recordMaterialMovement = useAppStore((s) => s.recordMaterialMovement);
  const pushToast = useAppStore((s) => s.pushToast);

  const perms = ROLE_DEFINITIONS[activeRole].permissions;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [detailMat, setDetailMat] = useState<MaterialItem | null>(null);
  const [moveType, setMoveType] = useState<'Receipt' | 'Reserve' | 'Release' | 'Issue' | 'Return' | 'Adjustment'>('Receipt');
  const [moveQty, setMoveQty] = useState(50);
  const [moveNote, setMoveNote] = useState('');
  const [moveOrderId, setMoveOrderId] = useState('');
  const [moveError, setMoveError] = useState('');

  // Create form state
  const [materialSku, setMaterialSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState(settings.materialCategories[0] ?? 'Upper Material');
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? '');
  const [lotNumber, setLotNumber] = useState('');
  const [unit, setUnit] = useState<MaterialUnit>('sq.ft');
  const [requiredQty, setRequiredQty] = useState(200);
  const [availableQty, setAvailableQty] = useState(250);
  const [reorderLevel, setReorderLevel] = useState(100);
  const [unitCostInr, setUnitCostInr] = useState(120);
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const id = searchParams.get('id');
    if (id) {
      const m = materials.find((x) => x.id === id);
      if (m) setDetailMat(m);
    }
  }, [searchParams, materials]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (m.archived) return false;
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && m.category !== categoryFilter) return false;
      if (q) {
        const supName = suppliers.find((s) => s.id === m.supplierId)?.name.toLowerCase() ?? '';
        if (
          !m.materialSku.toLowerCase().includes(q) &&
          !m.name.toLowerCase().includes(q) &&
          !m.lotNumber.toLowerCase().includes(q) &&
          !supName.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [materials, suppliers, search, statusFilter, categoryFilter]);

  function openCreate() {
    setMaterialSku('');
    setName('');
    setCategory(settings.materialCategories[0] ?? 'Upper Material');
    setSupplierId(suppliers[0]?.id ?? '');
    setLotNumber(`LOT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`);
    setUnit('sq.ft');
    setRequiredQty(200);
    setAvailableQty(250);
    setReorderLevel(100);
    setUnitCostInr(120);
    setNotes('');
    setFormErrors({});
    setCreateOpen(true);
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const parsed = materialSchema.safeParse({
      materialSku,
      name,
      category,
      supplierId,
      lotNumber,
      unit,
      requiredQty: Number(requiredQty),
      availableQty: Number(availableQty),
      reorderLevel: Number(reorderLevel),
      unitCostInr: Number(unitCostInr),
      notes,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) errs[String(issue.path[0])] = issue.message;
      setFormErrors(errs);
      return;
    }
    const res = addMaterial({ ...parsed.data, linkedStyleIds: styles.slice(0, 1).map((s) => s.id) });
    if (!res.ok) {
      setFormErrors({ materialSku: res.error ?? 'Failed to add material' });
      return;
    }
    pushToast({ type: 'success', title: 'Material Lot Added', message: `${parsed.data.materialSku} saved.` });
    setCreateOpen(false);
  }

  function handleMovement(e: React.FormEvent) {
    e.preventDefault();
    if (!detailMat) return;
    setMoveError('');
    const res = recordMaterialMovement(
      detailMat.id,
      moveType,
      Number(moveQty),
      moveNote.trim() || `${moveType} recorded in demo`,
      moveOrderId || undefined,
    );
    if (!res.ok) {
      setMoveError(res.error ?? 'Movement rejected');
      return;
    }
    pushToast({
      type: 'success',
      title: `Recorded ${moveType}`,
      message: `${moveQty} ${detailMat.unit} updated on ${detailMat.materialSku}.`,
    });
    setMoveNote('');
  }

  function handleExport(kind: 'csv' | 'xlsx') {
    const rows = filtered.map((m) => ({
      SKU: m.materialSku,
      Name: m.name,
      Category: m.category,
      Supplier: suppliers.find((s) => s.id === m.supplierId)?.name ?? m.supplierId,
      Lot: m.lotNumber,
      Unit: m.unit,
      Required: m.requiredQty,
      Available: m.availableQty,
      Reserved: m.reservedQty,
      Issued: m.issuedQty,
      Returned: m.returnedQty,
      'Unit Cost (INR)': m.unitCostInr,
      Status: m.status,
    }));
    if (kind === 'csv') exportToCsv('leo-footwearpro-materials', rows);
    else exportToExcel('leo-footwearpro-materials', 'Materials', rows);
    pushToast({ type: 'info', title: `Exported ${kind.toUpperCase()}`, message: `${rows.length} material records.` });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Material & Components"
        subtitle="Track supplied material lots, requirements, reservations, issues, and returns."
        badge={`${filtered.length} Lots`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
            {perms.canManageMaterials && (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Add Material Lot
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
              placeholder="Search SKU, lot, material, supplier..."
              className="w-full rounded-lg border border-chalk-300 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-chalk-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
          >
            <option value="ALL">All Categories</option>
            {settings.materialCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-chalk-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="Available">Available</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="No material lots found"
          description="Adjust your filters or add a new material SKU lot."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-chalk-200 bg-chalk-50 text-[11px] font-bold uppercase tracking-wider text-chalk-500 dark:border-zinc-800 dark:bg-ink-900 dark:text-zinc-400">
                  <th className="px-4 py-2.5">Material SKU</th>
                  <th className="px-4 py-2.5">Supplier / Lot</th>
                  <th className="px-4 py-2.5 text-right">Req.</th>
                  <th className="px-4 py-2.5 text-right">Available</th>
                  <th className="px-4 py-2.5 text-right">Reserved</th>
                  <th className="px-4 py-2.5 text-right">Issued / Ret</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
                {filtered.map((m) => {
                  const sup = suppliers.find((s) => s.id === m.supplierId);
                  return (
                    <tr key={m.id} className="hover:bg-chalk-50 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-ink-900 dark:text-white">{m.materialSku}</div>
                        <div className="text-[11px] text-chalk-500">{m.name}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-chalk-700 dark:text-zinc-300">{sup?.name ?? m.supplierId}</div>
                        <div className="font-mono text-[10.5px] text-chalk-500">{m.lotNumber}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatNumber(m.requiredQty)} <span className="text-[10px] text-chalk-400">{m.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {formatNumber(m.availableQty)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                        {formatNumber(m.reservedQty)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-chalk-600 dark:text-zinc-400">
                        {m.issuedQty} / {m.returnedQty}
                      </td>
                      <td className="px-4 py-3"><StatusBadge label={m.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="ghost" size="sm" onClick={() => setDetailMat(m)}>
                          <Eye className="h-3.5 w-3.5" /> Ledger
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

      {/* Detail & Movement Ledger Modal */}
      <Modal
        open={Boolean(detailMat)}
        onClose={() => {
          setDetailMat(null);
          if (searchParams.get('id')) {
            searchParams.delete('id');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        title={detailMat ? `${detailMat.materialSku} — ${detailMat.name}` : ''}
        subtitle={detailMat ? `Lot ${detailMat.lotNumber} · ${suppliers.find((s) => s.id === detailMat.supplierId)?.name ?? ''}` : ''}
        maxWidth="2xl"
      >
        {detailMat && (() => {
          const live = materials.find((x) => x.id === detailMat.id) ?? detailMat;
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-center">
                <div className="rounded-lg bg-chalk-50 p-2.5 dark:bg-ink-900">
                  <div className="text-[10px] font-bold uppercase text-chalk-500">Available</div>
                  <div className="font-mono text-base font-extrabold">{live.availableQty} {live.unit}</div>
                </div>
                <div className="rounded-lg bg-chalk-50 p-2.5 dark:bg-ink-900">
                  <div className="text-[10px] font-bold uppercase text-chalk-500">Reserved</div>
                  <div className="font-mono text-base font-extrabold text-amber-600">{live.reservedQty}</div>
                </div>
                <div className="rounded-lg bg-chalk-50 p-2.5 dark:bg-ink-900">
                  <div className="text-[10px] font-bold uppercase text-chalk-500">Issued</div>
                  <div className="font-mono text-base font-extrabold">{live.issuedQty}</div>
                </div>
                <div className="rounded-lg bg-chalk-50 p-2.5 dark:bg-ink-900">
                  <div className="text-[10px] font-bold uppercase text-chalk-500">Unit Cost</div>
                  <div className="font-mono text-base font-extrabold">{formatInr(live.unitCostInr)}</div>
                </div>
              </div>

              {perms.canManageMaterials && (
                <form onSubmit={handleMovement} className="rounded-xl border border-chalk-200 bg-chalk-50/70 p-3.5 space-y-3 dark:border-zinc-700 dark:bg-ink-900/50">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-ink-900 dark:text-white">
                    <ArrowRightLeft className="h-3.5 w-3.5 text-coral-500" /> Record Lot Movement
                  </div>
                  {moveError && <p className="text-xs font-medium text-rose-600">{moveError}</p>}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <select value={moveType} onChange={(e) => setMoveType(e.target.value as typeof moveType)} className={inputClass}>
                      <option value="Receipt">Receipt (+Available)</option>
                      <option value="Reserve">Reserve (Avail → Resv)</option>
                      <option value="Release">Release (Resv → Avail)</option>
                      <option value="Issue">Issue to Line</option>
                      <option value="Return">Return from Line</option>
                      <option value="Adjustment">Adjustment (-Avail)</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={moveQty}
                      onChange={(e) => setMoveQty(Number(e.target.value))}
                      className={inputClass}
                      placeholder="Qty"
                    />
                    <select value={moveOrderId} onChange={(e) => setMoveOrderId(e.target.value)} className={inputClass}>
                      <option value="">Optional PO link</option>
                      {orders.map((o) => (
                        <option key={o.id} value={o.id}>{o.orderNumber}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input value={moveNote} onChange={(e) => setMoveNote(e.target.value)} placeholder="Reference note..." className={inputClass} />
                    <Button type="submit" variant="primary" size="sm">Post</Button>
                  </div>
                </form>
              )}

              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-chalk-500">Movement Ledger</h4>
                {live.movements.length === 0 ? (
                  <p className="text-xs text-chalk-500">No ledger movements recorded yet.</p>
                ) : (
                  <div className="divide-y divide-chalk-200 rounded-lg border border-chalk-200 dark:divide-zinc-700 dark:border-zinc-700">
                    {live.movements.map((mv) => (
                      <div key={mv.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                        <div>
                          <span className="font-bold text-ink-900 dark:text-white">{mv.type}</span> · {mv.referenceNote}
                          <div className="text-[10.5px] text-chalk-500">{formatDateShort(mv.date)} · {mv.recordedBy}</div>
                        </div>
                        <span className="font-mono font-bold whitespace-nowrap">{mv.quantity} {live.unit}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Create Material Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Material / Component Lot"
        subtitle="Quantities are recorded as manually entered demonstration values."
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Save Lot</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Material SKU" required error={formErrors.materialSku}>
              <input value={materialSku} onChange={(e) => setMaterialSku(e.target.value)} placeholder="e.g. UP-SUEDE-102" className={inputClass} />
            </Field>
            <Field label="Material Name" required error={formErrors.name}>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Suede Upper Roll" className={inputClass} />
            </Field>
            <Field label="Category" required>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                {settings.materialCategories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Supplier" required>
              <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={inputClass}>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Lot Number" required error={formErrors.lotNumber}>
              <input value={lotNumber} onChange={(e) => setLotNumber(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Unit" required>
              <select value={unit} onChange={(e) => setUnit(e.target.value as MaterialUnit)} className={inputClass}>
                <option value="sq.ft">sq.ft</option>
                <option value="meters">meters</option>
                <option value="pairs">pairs</option>
                <option value="kg">kg</option>
                <option value="pcs">pcs</option>
                <option value="rolls">rolls</option>
              </select>
            </Field>
            <Field label="Required Qty">
              <input type="number" min={0} value={requiredQty} onChange={(e) => setRequiredQty(Number(e.target.value))} className={inputClass} />
            </Field>
            <Field label="Opening Available Qty">
              <input type="number" min={0} value={availableQty} onChange={(e) => setAvailableQty(Number(e.target.value))} className={inputClass} />
            </Field>
            <Field label="Reorder Threshold">
              <input type="number" min={0} value={reorderLevel} onChange={(e) => setReorderLevel(Number(e.target.value))} className={inputClass} />
            </Field>
            <Field label="Unit Cost (INR)">
              <input type="number" min={0} value={unitCostInr} onChange={(e) => setUnitCostInr(Number(e.target.value))} className={inputClass} />
            </Field>
          </div>
          <Field label="Notes">
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </Field>
        </form>
      </Modal>
    </div>
  );
};
