'use client';

import { useCallback, useEffect, useState } from 'react';
import { Flag, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/api';
import { toast } from '@/components/ui/Toast';
import { PageLoader } from '@/components/ui/Spinner';
import { apiErrorMessage } from '@/lib/errors';
import type { ReportRow } from '@/lib/reports';
import { ReportCard } from '@/components/communities/CommunitySettings';
import { cn } from '@/components/communities/CommunityUI';
import '@/components/communities/community-motion.css';

/**
 * File de modération de Saturn : profils, groupes, communautés et messages
 * privés signalés. Réservée aux comptes listés dans PLATFORM_ADMIN_EMAILS.
 */
export default function ModerationPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'open' | 'closed'>('open');
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api.get('/reports/access').then((r) => setAllowed(!!r.data.platformAdmin)).catch(() => setAllowed(false));
  }, []);

  const load = useCallback(async () => {
    setRows(null);
    try { const r = await api.get(`/reports/platform?status=${tab}`); setRows(r.data); }
    catch (e) { toast(apiErrorMessage(e, 'Chargement impossible'), 'error'); setRows([]); }
  }, [tab]);
  useEffect(() => { if (allowed) void load(); }, [allowed, load]);

  const resolve = async (id: string, status: 'RESOLVED' | 'DISMISSED' | 'OPEN') => {
    setBusy(id);
    try { await api.patch(`/reports/platform/${id}`, { status }); await load(); }
    catch (e) { toast(apiErrorMessage(e, 'Action refusée'), 'error'); }
    finally { setBusy(null); }
  };

  if (allowed === null) return <PageLoader label="Chargement…" />;
  if (!allowed) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center bg-[var(--sat-main)]">
        <ShieldAlert size={32} className="text-[var(--sat-faint)]" />
        <p className="font-bold text-[var(--sat-text)]">Espace réservé à la modération de Saturn</p>
      </div>
    );
  }
  return (
    <div className="flex-1 overflow-y-auto bg-[var(--sat-main)]">
      <div className="max-w-3xl mx-auto px-4 md:px-8 py-8 md:py-12">
        <h1 className="text-2xl font-bold text-[var(--sat-text)] flex items-center gap-3"><Flag size={24} className="text-[#B3261E]" /> Modération</h1>
        <p className="mt-2 mb-8 text-[15px] text-[var(--sat-muted)]">Profils, groupes, communautés et messages privés signalés par les utilisateurs.</p>
        <div className="inline-flex p-1 rounded-full bg-[var(--sat-hover)] mb-6">
          {(['open', 'closed'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={cn('sat-c-press px-5 py-2.5 rounded-full text-sm font-semibold transition',
                tab === t ? 'bg-[var(--sat-surface)] text-[var(--sat-text)] shadow-sm' : 'text-[var(--sat-muted)]')}>
              {t === 'open' ? 'À examiner' : 'Traités'}
            </button>
          ))}
        </div>
        {!rows ? <PageLoader label="Chargement…" /> : rows.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-[var(--sat-border-2)] px-6 py-12 text-center text-[var(--sat-muted)]">Rien ici pour le moment.</p>
        ) : (
          <div className="space-y-4 sat-c-stagger">
            {rows.map((r) => <ReportCard key={r.id} r={r} canDeleteMessage={false} busy={busy === r.id} onResolve={(status) => resolve(r.id, status)} />)}
          </div>
        )}
      </div>
    </div>
  );
}
