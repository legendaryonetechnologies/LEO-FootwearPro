import React, { useState } from 'react';
import { Save, Download, Upload, RotateCcw, Shield, Building2, Sliders, Database } from 'lucide-react';
import { Button, Card, Field, Modal, PageHeader, StatusBadge, inputClass } from '@/components/ui/Primitives';
import { useAppStore } from '@/store/useAppStore';
import { ROLE_LIST } from '@/lib/permissions';
import { downloadBlob } from '@/lib/format';

export const SettingsPage: React.FC = () => {
  const settings = useAppStore((s) => s.settings);
  const activeRole = useAppStore((s) => s.activeRole);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const exportBackupJson = useAppStore((s) => s.exportBackupJson);
  const importBackupJson = useAppStore((s) => s.importBackupJson);
  const resetDemoData = useAppStore((s) => s.resetDemoData);
  const pushToast = useAppStore((s) => s.pushToast);

  const [tab, setTab] = useState<'profile' | 'workflow' | 'roles' | 'data'>('profile');
  const [draft, setDraft] = useState(settings);
  const [resetOpen, setResetOpen] = useState(false);
  const [importError, setImportError] = useState('');

  function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    updateSettings(draft);
    pushToast({ type: 'success', title: 'Settings Saved', message: 'Company profile and print headers updated.' });
  }

  function handleDownloadBackup() {
    const json = exportBackupJson();
    downloadBlob(new Blob([json], { type: 'application/json' }), 'leo-footwearpro-backup.json');
    pushToast({ type: 'success', title: 'Backup Downloaded', message: 'Saved local JSON snapshot.' });
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importBackupJson(String(reader.result ?? ''));
      if (!res.ok) {
        setImportError(res.error ?? 'Backup restore failed');
        pushToast({ type: 'error', title: 'Import Aborted', message: res.error });
        return;
      }
      pushToast({ type: 'success', title: 'Backup Restored', message: 'Demo database validated and loaded.' });
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Settings & Data Governance"
        subtitle="Configure factory profile, numbering prefixes, workflow guardrails, simulated roles, and browser backups."
      />

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-chalk-200 bg-white p-1.5 dark:border-zinc-800 dark:bg-ink-850 w-fit">
        {([
          ['profile', 'Company Profile', <Building2 className="h-3.5 w-3.5" />],
          ['workflow', 'Rules & Numbering', <Sliders className="h-3.5 w-3.5" />],
          ['roles', 'Role Matrix (Demo)', <Shield className="h-3.5 w-3.5" />],
          ['data', 'Backup & Reset', <Database className="h-3.5 w-3.5" />],
        ] as const).map(([key, label, icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === key ? 'bg-ink-900 text-white dark:bg-coral-500' : 'text-chalk-600 hover:bg-chalk-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <Card className="p-5">
          <form onSubmit={saveProfile} className="space-y-4 max-w-3xl">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field label="Company Name">
                <input value={draft.companyName} onChange={(e) => setDraft({ ...draft, companyName: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Factory Unit Label">
                <input value={draft.factoryUnit} onChange={(e) => setDraft({ ...draft, factoryUnit: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Address">
                <input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} className={inputClass} />
              </Field>
              <Field label="City / State / PIN">
                <input
                  value={`${draft.city}, ${draft.state} ${draft.pincode}`}
                  onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Demo Phone">
                <input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Demo Email">
                <input value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Reference Tax Label (Fictional Demo Only)">
                <input value={draft.gstLabel} onChange={(e) => setDraft({ ...draft, gstLabel: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Working Hours">
                <input value={draft.workingHours} onChange={(e) => setDraft({ ...draft, workingHours: e.target.value })} className={inputClass} />
              </Field>
            </div>
            <Field label="Printable Footer Note">
              <input value={draft.printFooterNote} onChange={(e) => setDraft({ ...draft, printFooterNote: e.target.value })} className={inputClass} />
            </Field>
            <Button type="submit" variant="primary" size="sm">
              <Save className="h-3.5 w-3.5" /> Save Profile Settings
            </Button>
          </form>
        </Card>
      )}

      {tab === 'workflow' && (
        <Card className="p-5 space-y-5 max-w-3xl">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-ink-900 dark:text-white">Workflow Guardrails</h3>
            <label className="flex items-start gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={draft.requireExceptionForStageOverflow}
                onChange={(e) => setDraft({ ...draft, requireExceptionForStageOverflow: e.target.checked })}
                className="mt-0.5 accent-coral-500"
              />
              <span>
                <b>Require documented exception on stage overflow</b>
                <span className="block text-chalk-500">Prevents later production stages from exceeding prior stage accepted quantity without a written exception note.</span>
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enableLowStockAlerts}
                onChange={(e) => setDraft({ ...draft, enableLowStockAlerts: e.target.checked })}
                className="mt-0.5 accent-coral-500"
              />
              <span><b>Show low-stock material alerts on dashboard</b></span>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Object.entries(draft.numberingPrefixes).map(([k, v]) => (
              <Field key={k} label={`${k.toUpperCase()} Prefix`}>
                <input
                  value={v}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      numberingPrefixes: { ...draft.numberingPrefixes, [k]: e.target.value.toUpperCase() },
                    })
                  }
                  className={inputClass}
                />
              </Field>
            ))}
          </div>
          <Button variant="primary" size="sm" onClick={saveProfile}>
            <Save className="h-3.5 w-3.5" /> Save Rules &amp; Prefixes
          </Button>
        </Card>
      )}

      {tab === 'roles' && (
        <Card className="p-5 space-y-3">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
            <b>Demo Notice:</b> Role switching and permission matrices below are simulated frontend controls stored in your browser. They are not production-grade authentication or security.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-chalk-200 text-[11px] font-bold uppercase text-chalk-500 dark:border-zinc-800">
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 px-2 text-center">Styles</th>
                  <th className="py-2 px-2 text-center">Approve Sample</th>
                  <th className="py-2 px-2 text-center">Orders</th>
                  <th className="py-2 px-2 text-center">Materials</th>
                  <th className="py-2 px-2 text-center">Production</th>
                  <th className="py-2 px-2 text-center">Pack/Ship</th>
                  <th className="py-2 px-2 text-center">Settings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chalk-100 dark:divide-zinc-800">
                {ROLE_LIST.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2 font-bold">
                        {r.label}
                        {activeRole === r.id && <StatusBadge label="Active" tone="coral" />}
                      </div>
                      <div className="text-[11px] text-chalk-500">{r.demoName}</div>
                    </td>
                    {[
                      r.permissions.canCreateStyle,
                      r.permissions.canApproveSample,
                      r.permissions.canCreateOrder,
                      r.permissions.canManageMaterials,
                      r.permissions.canLogProduction,
                      r.permissions.canPackAndShip,
                      r.permissions.canConfigureSettings,
                    ].map((allowed, idx) => (
                      <td key={idx} className="py-2.5 px-2 text-center">
                        <StatusBadge label={allowed ? 'Yes' : 'No'} tone={allowed ? 'success' : 'neutral'} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'data' && (
        <Card className="p-5 space-y-5 max-w-2xl">
          <div className="text-xs text-chalk-600 dark:text-zinc-300 space-y-1">
            <p><b>Local Browser Storage:</b> All records stay in your browser&apos;s <code>localStorage</code>. No external server, database, or cloud account is used.</p>
            <p>Refreshing the page preserves your changes automatically.</p>
          </div>
          {importError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
              {importError}
            </div>
          )}
          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" size="sm" onClick={handleDownloadBackup}>
              <Download className="h-3.5 w-3.5" /> Export JSON Backup
            </Button>
            <label className="inline-flex items-center gap-2 rounded-lg border border-chalk-300 bg-white px-3.5 py-2 text-xs font-semibold text-ink-900 hover:bg-chalk-100 cursor-pointer dark:border-zinc-700 dark:bg-ink-850 dark:text-white">
              <Upload className="h-3.5 w-3.5" /> Import JSON Backup
              <input type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
            </label>
            <Button variant="danger" size="sm" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </Button>
          </div>
        </Card>
      )}

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Demo Data?"
        subtitle="This will replace all edits in this browser with the original synthetic seed fixtures."
        maxWidth="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setResetOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                resetDemoData();
                setResetOpen(false);
                pushToast({ type: 'info', title: 'Demo Data Reset', message: 'Restored original seed records.' });
              }}
            >
              Confirm Reset
            </Button>
          </>
        }
      >
        <p className="text-xs text-chalk-600 dark:text-zinc-300">
          Are you sure? Consider exporting a JSON backup first if you want to keep your current records.
        </p>
      </Modal>
    </div>
  );
};
