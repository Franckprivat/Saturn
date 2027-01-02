'use client';

import { useState } from 'react';
import { Lock } from 'lucide-react';
import { MobileBackButton } from '@/components/layout/MobileBackButton';
import { LockCodeDialog } from './ChatDialogs';

/** Écran d'une discussion verrouillée, tant que le code secret n'a pas été saisi. */
export function LockedConversation({ onBack }: { onBack: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="flex-1 flex flex-col">
      <div className="h-14 md:hidden px-3 flex items-center" style={{ borderBottom: '1px solid var(--sat-border)' }}>
        <MobileBackButton onClick={onBack} label="Retour aux conversations" />
      </div>
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="text-center max-w-xs space-y-4">
          <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center"
            style={{ background: 'var(--sat-surface)', color: 'var(--sat-accent)' }}>
            <Lock size={32} strokeWidth={1.75} />
          </div>
          <div>
            <p className="font-bold text-base">Discussion verrouillée</p>
            <p className="text-sm mt-1" style={{ color: 'var(--sat-muted)' }}>
              Entre ton code secret pour lire et écrire dans cette discussion.
            </p>
          </div>
          <button onClick={() => setAsking(true)}
            className="px-5 py-2.5 rounded-full text-sm font-bold text-white transition hover:opacity-90"
            style={{ background: 'var(--sat-accent)' }}>
            Déverrouiller
          </button>
        </div>
      </div>
      {asking && <LockCodeDialog mode="verify" onClose={() => setAsking(false)} onDone={() => setAsking(false)} />}
    </div>
  );
}
