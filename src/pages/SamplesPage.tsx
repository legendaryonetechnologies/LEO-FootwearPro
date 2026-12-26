import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Kanban,
  Table2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Clock,
  Download,
  ClipboardCheck,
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
import { formatDateShort, isOverdueDate, todayIso } from '@/lib/format';
import { exportToCsv } from '@/lib/exports';
import { ApprovalStage, SampleApproval } from '@/types/domain';
import { sampleSchema } from '@/lib/validation';

const STAGES: ApprovalStage[] = ['Requested', 'In Review', 'Revision Required', 'Approved', 'Rejected'];

export const SamplesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const samples = useAppStore((s) => s.samples);
  const styles = useAppStore((s) => s.styles);
  const buyers = useAppStore((s) => s.buyers);
  const activeRole = useAppStore((s) => s.activeRole);
  const addSample = useAppStore((s) => s.addSample);
  const updateSampleStage = useAppStore((s) => s.updateSampleStage);
  const pushToast = useAppStore((s) => s.pushToast);

  const perms = ROLE_DEFINITIONS[activeRole].permissions;

  const [view, setView] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [styleFilter, setStyleFilter] = useState(searchParams.get('styleId') ?? 'ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [reviewSample, setReviewSample] = useState<SampleApproval | null>(null);
  const [decisionStage, setDecisionStage] = useState<ApprovalStage>('Approved');
  const [decisionComment, setDecisionComment] = useState('');
  const [decisionScore, setDecisionScore] = useState(90);

  // Create form
  const [styleId, setStyleId] = useState(styles[0]?.id ?? '');
  const [styleRevision, setStyleRevision] = useState(styles[0]?.revision ?? 'Rev 1');
  const [sampleType, setSampleType] = useState<SampleApproval['sampleType']>('Proto');
  const [dueDate, setDueDate] = useState(todayIso());
  const [reviewerName, setReviewerName] = useState(ROLE_DEFINITIONS[activeRole].demoName);
  const [reviewerRole, setReviewerRole] = useState(ROLE_DEFINITIONS[activeRole].label);
  const [notes, setNotes] = useState('');
  const [referenceImageUrl, setReferenceImageUrl] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const id = searchParams.get('id');
    if (id) {
      const found = samples.find((sp) => sp.id === id);
      if (found) openReview(found);
    }
    const stFilter = searchParams.get('styleId');
    if (stFilter) setStyleFilter(stFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return samples.filter((sp) => {
      if (sp.archived) return false;
      if (stageFilter !== 'ALL' && sp.stage !== stageFilter) return false;
      if (styleFilter !== 'ALL' && sp.styleId !== styleFilter) return false;
      if (q) {
        const st = styles.find((x) => x.id === sp.styleId);
        const match =
          sp.refId.toLowerCase().includes(q) ||
          sp.notes.toLowerCase().includes(q) ||
          sp.reviewerName.toLowerCase().includes(q) ||
          (st?.styleCode.toLowerCase().includes(q) ?? false);
        if (!match) return false;
      }
      return true;
    });
  }, [samples, styles, search, stageFilter, styleFilter]);

  function openCreate() {
    const firstStyle = styles.find((s) => !s.archived) ?? styles[0];
    setStyleId(firstStyle?.id ?? '');
    setStyleRevision(firstStyle?.revision ?? 'Rev 1');
    setSampleType('Pre-Production (PP)');
    setDueDate(todayIso());
    setReviewerName(ROLE_DEFINITIONS[activeRole].demoName);
    setReviewerRole(ROLE_DEFINITIONS[activeRole].label);
    setNotes('');
    setReferenceImageUrl('');
    setFormErrors({});
    setCreateOpen(true);
  }

  function openReview(sp: SampleApproval) {
    setReviewSample(sp);
    setDecisionStage(sp.stage === 'Requested' ? 'In Review' : sp.stage);
    setDecisionComment(sp.decisionComment ?? '');
    setDecisionScore(sp.score || 85);
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const parsed = sampleSchema.safeParse({
      styleId,
      styleRevision,
      sampleType,
      dueDate,
      reviewerName,
      reviewerRole,
      score: 0,
      notes,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) errs[String(issue.path[0])] = issue.message;
      setFormErrors(errs);
      return;
    }
    const res = addSample({
      ...parsed.data,
      requestDate: todayIso(),
      referenceImageUrl: referenceImageUrl || undefined,
    });
    if (!res.ok) {
      setFormErrors({ styleId: res.error ?? 'Unable to create sample request' });
      return;
    }
    pushToast({ type: 'success', title: 'Sample Request Created', message: `${parsed.data.sampleType} logged.` });
    setCreateOpen(false);
  }

  function applyDecision(targetStage: ApprovalStage) {
    if (!reviewSample) return;
    if (!perms.canApproveSample && (targetStage === 'Approved' || targetStage === 'Rejected')) {
      pushToast({
        type: 'warning',
        title: 'Permission Restricted (Demo Role)',
        message: 'Switch to Factory Owner, Sample Coordinator, or QC Reviewer to approve or reject.',
      });
      return;
    }
    const res = updateSampleStage(reviewSample.id, targetStage, decisionComment, decisionScore);
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Update Failed', message: res.error });
      return;
    }
    pushToast({
      type: targetStage === 'Approved' ? 'success' : targetStage === 'Rejected' ? 'warning' : 'info',
      title: `Sample Marked ${targetStage}`,
      message:
        targetStage === 'Approved'
          ? 'Style revision is now unlocked for Buyer Order Matrix.'
          : `${reviewSample.refId} updated.`,
    });
    setReviewSample(null);
    if (searchParams.get('id')) {
      searchParams.delete('id');
      setSearchParams(searchParams, { replace: true });
    }
  }

  function handleExport() {
    const rows = filtered.map((sp) => {
      const st = styles.find((x) => x.id === sp.styleId);
      return {
        'Ref ID': sp.refId,
        'Style Code': st?.styleCode ?? sp.styleId,
        Revision: sp.styleRevision,
        Type: sp.sampleType,
        Stage: sp.stage,
        Score: sp.score,
        Reviewer: sp.reviewerName,
        'Due Date': sp.dueDate,
        'Decision Date': sp.decisionDate ?? '—',
        Notes: sp.notes,
      };
    });
    exportToCsv('leo-footwearpro-samples', rows);
    pushToast({ type: 'info', title: 'Exported CSV', message: `${rows.length} sample records exported.` });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Samples & Buyer Approvals"
        subtitle="Only an approved style revision can progress into a confirmed Buyer Order Matrix."
        badge={`${filtered.length} Samples`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> New Sample Request
            </Button>
          </>
        }
      />

      <Card className="p-3">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-chalk-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search sample ref, style, reviewer..."
                className="w-full rounded-lg border border-chalk-300 bg-white py-1.5 pl-8 pr-3 text-xs text-ink-900 focus:border-coral-500 focus:outline-none dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
              />
            </div>
            <select
              value={styleFilter}
              onChange={(e) => setStyleFilter(e.target.value)}
              className="rounded-lg border border-chalk-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
            >
              <option value="ALL">All Styles</option>
              {styles.map((st) => (
                <option key={st.id} value={st.id}>{st.styleCode} — {st.styleName}</option>
              ))}
            </select>
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="rounded-lg border border-chalk-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-ink-900 dark:text-white"
            >
              <option value="ALL">All Stages</option>
              {STAGES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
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
              <Kanban className="h-3.5 w-3.5" /> Board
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

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-5 w-5" />}
          title="No sample records found"
          description="Create a sample request to start the buyer approval workflow for a style revision."
          action={<Button variant="primary" size="sm" onClick={openCreate}>New Sample Request</Button>}
        />
      ) : view === 'board' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          {STAGES.map((stage) => {
            const items = filtered.filter((sp) => sp.stage === stage);
            return (
              <div
                key={stage}
                className="flex flex-col rounded-xl border border-chalk-200 bg-chalk-50/80 p-2.5 dark:border-zinc-800 dark:bg-ink-900/50"
              >
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-ink-900 dark:text-white">{stage}</span>
                  <span className="rounded-full bg-chalk-200 px-2 py-0.5 text-[10px] font-bold text-chalk-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {items.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map((sp) => {
                    const st = styles.find((x) => x.id === sp.styleId);
                    const buyer = st ? buyers.find((b) => b.id === st.buyerId) : undefined;
                    const overdue =
                      ['Requested', 'In Review', 'Revision Required'].includes(sp.stage) && isOverdueDate(sp.dueDate);
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => openReview(sp)}
                        className="w-full rounded-lg border border-chalk-200 bg-white p-3 text-left shadow-2xs transition-colors hover:border-coral-400 dark:border-zinc-700 dark:bg-ink-850 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[11px] font-bold text-ink-900 dark:text-white">{sp.refId}</span>
                          <span className="rounded bg-chalk-100 px-1.5 py-0.5 text-[10px] font-semibold text-chalk-700 dark:bg-zinc-700 dark:text-zinc-200">
                            {sp.styleRevision}
                          </span>
                        </div>
                        <div className="mt-1 text-xs font-bold text-ink-900 dark:text-white truncate">
                          {st?.styleCode ?? sp.styleId}
                        </div>
                        <div className="text-[11px] text-chalk-500 dark:text-zinc-400 truncate">
                          {sp.sampleType} · {buyer?.name ?? ''}
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[10.5px]">
                          <span className={`flex items-center gap-1 ${overdue ? 'font-bold text-rose-600' : 'text-chalk-500'}`}>
                            <Clock className="h-3 w-3" />
                            {formatDateShort(sp.dueDate)}
                          </span>
                          {sp.score > 0 && (
                            <span className="font-mono font-bold text-coral-600 dark:text-coral-400">{sp.score}/100</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                  {items.length === 0 && (
                    <div className="rounded-lg border border-dashed border-chalk-300 py-6 text-center text-[11px] text-chalk-400 dark:border-zinc-700">
                      Empty
                    </div>
                  )}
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
                  <th className="px-4 py-2.5">Style / Rev</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Due Date</th>
                  <th className="px-4 py-2.5">Reviewer</th>
                  <th className="px-4 py-2.5 text-center">Score</th>
                  <th className="px-4 py-2.5">Stage</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
                {filtered.map((sp) => {
                  const st = styles.find((x) => x.id === sp.styleId);
                  return (
                    <tr key={sp.id} className="hover:bg-chalk-50 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-2.5 font-mono font-bold text-ink-900 dark:text-white">{sp.refId}</td>
                      <td className="px-4 py-2.5">
                        <span className="font-semibold">{st?.styleCode ?? sp.styleId}</span> · {sp.styleRevision}
                      </td>
                      <td className="px-4 py-2.5">{sp.sampleType}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{formatDateShort(sp.dueDate)}</td>
                      <td className="px-4 py-2.5">{sp.reviewerName}</td>
                      <td className="px-4 py-2.5 text-center font-mono font-bold">{sp.score > 0 ? `${sp.score}` : '—'}</td>
                      <td className="px-4 py-2.5"><StatusBadge label={sp.stage} /></td>
                      <td className="px-4 py-2.5 text-right">
                        <Button variant="ghost" size="sm" onClick={() => openReview(sp)}>Review</Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create Sample Request Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Sample Approval Request"
        subtitle="Log a sample submission linked to a specific style revision."
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Create Request</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Style" required error={formErrors.styleId}>
              <select
                value={styleId}
                onChange={(e) => {
                  const id = e.target.value;
                  setStyleId(id);
                  const st = styles.find((x) => x.id === id);
                  if (st) setStyleRevision(st.revision);
                }}
                className={inputClass}
              >
                {styles.filter((s) => !s.archived).map((st) => (
                  <option key={st.id} value={st.id}>{st.styleCode} — {st.styleName}</option>
                ))}
              </select>
            </Field>
            <Field label="Style Revision" required error={formErrors.styleRevision}>
              <input value={styleRevision} onChange={(e) => setStyleRevision(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Sample Type" required>
              <select value={sampleType} onChange={(e) => setSampleType(e.target.value as SampleApproval['sampleType'])} className={inputClass}>
                <option value="Proto">Proto</option>
                <option value="Fit">Fit</option>
                <option value="Salesman">Salesman</option>
                <option value="Pre-Production (PP)">Pre-Production (PP)</option>
                <option value="Shipment Sample">Shipment Sample</option>
              </select>
            </Field>
            <Field label="Review Due Date" required error={formErrors.dueDate}>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Reviewer Name" required error={formErrors.reviewerName}>
              <input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Reviewer Role" required>
              <input value={reviewerRole} onChange={(e) => setReviewerRole(e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Field label="Reference Image (optional local preview)">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setReferenceImageUrl(String(reader.result ?? ''));
                reader.readAsDataURL(file);
              }}
              className="text-xs text-chalk-600"
            />
          </Field>
          <Field label="Submission Notes">
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Record swatch or fit reference notes..." className={inputClass} />
          </Field>
        </form>
      </Modal>

      {/* Review / Decision Modal */}
      <Modal
        open={Boolean(reviewSample)}
        onClose={() => {
          setReviewSample(null);
          if (searchParams.get('id')) {
            searchParams.delete('id');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        title={reviewSample ? `Review ${reviewSample.refId}` : ''}
        subtitle={
          reviewSample
            ? `${styles.find((x) => x.id === reviewSample.styleId)?.styleCode ?? ''} · ${reviewSample.styleRevision} · ${reviewSample.sampleType}`
            : ''
        }
        maxWidth="xl"
        footer={
          reviewSample && (
            <div className="flex flex-wrap items-center justify-between w-full gap-2">
              <div className="flex items-center gap-1.5">
                {reviewSample.stage === 'Approved' && (
                  <Button variant="secondary" size="sm" onClick={() => navigate(`/orders?new=1&styleId=${reviewSample.styleId}`)}>
                    Create Order Matrix
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => applyDecision('In Review')}>
                  In Review
                </Button>
                <Button variant="outline" size="sm" onClick={() => applyDecision('Revision Required')}>
                  <RotateCcw className="h-3.5 w-3.5" /> Request Revision
                </Button>
                <Button variant="danger" size="sm" onClick={() => applyDecision('Rejected')}>
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </Button>
                <Button variant="primary" size="sm" onClick={() => applyDecision('Approved')}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve Revision
                </Button>
              </div>
            </div>
          )
        }
      >
        {reviewSample && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={reviewSample.stage} />
              <StatusBadge label={`Due: ${formatDateShort(reviewSample.dueDate)}`} tone="neutral" />
              <StatusBadge label={`Revisions: ${reviewSample.revisionCount}`} tone="neutral" />
            </div>

            {reviewSample.referenceImageUrl && (
              <img
                src={reviewSample.referenceImageUrl}
                alt="Sample reference"
                className="max-h-48 w-full rounded-lg border border-chalk-200 object-cover"
              />
            )}

            <div className="rounded-lg border border-chalk-200 bg-chalk-50 p-3 text-xs dark:border-zinc-700 dark:bg-ink-900">
              <div className="font-bold text-ink-900 dark:text-white mb-1">Submission Notes</div>
              <p className="text-chalk-600 dark:text-zinc-300">{reviewSample.notes || '—'}</p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Manual Feedback Score (0–100)" hint="Recorded demonstration label">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={decisionScore}
                  onChange={(e) => setDecisionScore(Number(e.target.value))}
                  className={inputClass}
                />
              </Field>
              <Field label="Current Target Stage">
                <select
                  value={decisionStage}
                  onChange={(e) => setDecisionStage(e.target.value as ApprovalStage)}
                  className={inputClass}
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Reviewer Decision Comment">
              <textarea
                rows={3}
                value={decisionComment}
                onChange={(e) => setDecisionComment(e.target.value)}
                placeholder="Document buyer feedback, fit note, or reason for approval/rejection..."
                className={inputClass}
              />
            </Field>
          </div>
        )}
      </Modal>
    </div>
  );
};
