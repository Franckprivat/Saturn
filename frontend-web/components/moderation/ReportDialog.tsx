'use client';

import { useState } from 'react';
import { Check, Flag } from 'lucide-react';
import { api } from '@/lib/api';
import { toast } from '@/components/ui/Toast';
import { apiErrorMessage } from '@/lib/errors';
import { REPORT_REASONS, type ReportReason, type ReportTarget } from '@/lib/reports';
import { Dialog, INPUT_CLASS, cn } from '@/components/communities/CommunityUI';
import '@/components/communities/community-motion.css';

export interface ReportTargetRef {
  type: ReportTarget;
  /** Nom affiché dans le titre (« Signaler Léa », « Signaler ce message »…) */
  label: string;
  userId?: string;
  conversationId?: string;
  messageId?: string;
  communityId?: string;
}

/**
 * Signalement en deux temps : un motif (liste claire), puis quelques mots
 * facultatifs. Une case propose l'action qui va avec : bloquer la personne,
 * quitter le groupe ou la communauté. Le signalement reste anonyme.
 */
export function ReportDialog({ target, onClose, followUp, onDone }: {
  target: ReportTargetRef;
  onClose: () => void;
  /** Action proposée en même temps (ex. « Bloquer Léa »), cochée par défaut */
  followUp?: { label: string; run: () => Promise<void> | void };
  onDone?: () => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [alsoFollowUp, setAlsoFollowUp] = useState(!!followUp);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (!reason || busy) return;
    setBusy(true);
    try {
      await api.post('/reports', {
        targetType: target.type,
        reason,
        details: details.trim() || undefined,
        userId: target.userId,
        conversationId: target.type === 'GROUP' ? target.conversationId : undefined,
        messageId: target.messageId,
        communityId: target.communityId,
      });
      setSent(true);
      if (followUp && alsoFollowUp) await followUp.run();
      onDone?.();
    } catch (err) {
      toast(apiErrorMessage(err, 'Signalement impossible'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <Dialog title="Merci pour ton signalement" onClose={onClose}>
        <div className="sat-c-pop flex flex-col items-center text-center gap-3 py-2">
          <span className="w-14 h-14 rounded-full flex items-center justify-center bg-[var(--sat-accent)] text-white">
            <Check size={26} strokeWidth={2.6} />
          </span>
          <p className="text-sm text-[var(--sat-muted)] leading-relaxed">
            {target.communityId && target.type !== 'COMMUNITY'
              ? 'L’équipe de la communauté va l’examiner.'
              : 'La modération de Saturn va l’examiner.'}{' '}
            La personne concernée ne saura pas que c’est toi.
          </p>
          <button onClick={onClose} className="sat-c-press mt-2 w-full py-3 rounded-full text-sm font-bold bg-[var(--sat-hover)] text-[var(--sat-text)]">
            Fermer
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={`Signaler ${target.label}`} onClose={onClose} width="max-w-md">
      <p className="text-sm text-[var(--sat-muted)] mb-4 -mt-1">Qu’est-ce qui ne va pas ? Ton signalement est anonyme.</p>
      <div className="sat-c-stagger grid gap-2 max-h-[46vh] overflow-y-auto pr-1 -mr-1">
        {REPORT_REASONS.map((r) => {
          const active = reason === r.value;
          return (
            <button key={r.value} onClick={() => setReason(r.value)}
              className={cn(
                'sat-c-press w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-left border transition',
                active ? 'border-[var(--sat-accent)] bg-[var(--sat-active)]' : 'border-[var(--sat-border)] hover:bg-[var(--sat-hover)]',
              )}>
              <span className={cn('w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition',
                active ? 'border-[var(--sat-accent)] bg-[var(--sat-accent)]' : 'border-[var(--sat-border-2)]')}>
                {active && <Check size={12} strokeWidth={3} className="text-white" />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--sat-text)]">{r.label}</span>
                <span className="block text-xs text-[var(--sat-muted)] truncate">{r.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {reason && (
        <div className="sat-c-rise mt-4 space-y-3">
          <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} rows={3}
            placeholder={reason === 'OTHER' ? 'Explique en quelques mots' : 'Détails (facultatif)'}
            className={cn(INPUT_CLASS, 'resize-none')} />
          {followUp && (
            <label className="flex items-center gap-3 px-1 cursor-pointer select-none">
              <button type="button" role="switch" aria-checked={alsoFollowUp} onClick={() => setAlsoFollowUp((v) => !v)} className="sat-c-switch" />
              <span className="text-sm font-medium text-[var(--sat-text)]">{followUp.label}</span>
            </label>
          )}
        </div>
      )}

      <div className="flex gap-3 mt-5">
        <button onClick={onClose} className="sat-c-press flex-1 py-3 rounded-full text-sm font-bold bg-[var(--sat-hover)] text-[var(--sat-text)]">Annuler</button>
        <button onClick={submit} disabled={!reason || busy || (reason === 'OTHER' && !details.trim())}
          className="sat-c-press flex-1 py-3 rounded-full text-sm font-bold text-white bg-[#B3261E] disabled:opacity-40 flex items-center justify-center gap-2">
          <Flag size={16} strokeWidth={2.2} /> {busy ? 'Envoi…' : 'Signaler'}
        </button>
      </div>
    </Dialog>
  );
}
