'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { toast } from '@/components/ui/Toast';
import { isMuted, useChatStore, type Conversation, type ConversationSettings } from '@/store/chatStore';
import { Heart, HeartOff } from 'lucide-react';
import { ArchiveIcon, BellIcon, BellOffIcon, PinIcon, PinOffIcon, UnarchiveIcon } from '@/components/ui/Icons';

export type SettingsPatch = {
  pinned?: boolean;
  mute?: 'off' | '8h' | '1w' | 'always';
  archived?: boolean;
  favorite?: boolean;
  locked?: boolean;
  lockCode?: string;
};

/** Enregistre un réglage personnel de la discussion et met la liste à jour. */
export async function updateConversationSettings(conv: Conversation, patch: SettingsPatch) {
  try {
    const res = await api.patch<ConversationSettings>(`/conversations/${conv.id}/settings`, patch);
    useChatStore.getState().patchConversation(conv.id, { mySettings: res.data });
    if (patch.archived !== undefined) toast(patch.archived ? 'Discussion archivée' : 'Discussion désarchivée', 'success');
    if (patch.mute && patch.mute !== 'off') toast('Notifications coupées pour cette discussion', 'success');
    if (patch.favorite !== undefined) toast(patch.favorite ? 'Ajoutée aux favoris' : 'Retirée des favoris', 'success');
    if (patch.locked !== undefined) toast(patch.locked ? 'Discussion verrouillée' : 'Discussion déverrouillée', 'success');
  } catch (err) {
    toast(apiErrorMessage(err, 'Réglage impossible'), 'error');
  }
}

function Item({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick}
      className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] text-left rounded-lg transition hover:bg-[var(--sat-hover)]"
      style={{ color: 'var(--sat-text)' }}>
      <span style={{ color: 'var(--sat-muted)' }}>{icon}</span>
      {label}
    </button>
  );
}

/**
 * Menu d'une discussion dans la liste (clic droit ou bouton « ⋮ ») :
 * épingler, mettre en sourdine, archiver — comme WhatsApp.
 */
export function ConversationMenu({ conv, onClose, style }: { conv: Conversation; onClose: () => void; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const [muteOpen, setMuteOpen] = useState(false);
  const s = conv.mySettings;
  const muted = isMuted(s);

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const act = (patch: SettingsPatch) => { onClose(); void updateConversationSettings(conv, patch); };

  return (
    <div ref={ref} role="menu" className="absolute z-40 w-56 p-1 rounded-xl shadow-xl"
      style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)', ...style }}
      onClick={(e) => e.stopPropagation()}>
      {!s?.archivedAt && (
        <Item icon={s?.pinnedAt ? <PinOffIcon size={15} /> : <PinIcon size={15} />}
          label={s?.pinnedAt ? 'Désépingler' : 'Épingler en haut'} onClick={() => act({ pinned: !s?.pinnedAt })} />
      )}
      {muted ? (
        <Item icon={<BellIcon size={15} />} label="Réactiver les notifications" onClick={() => act({ mute: 'off' })} />
      ) : muteOpen ? (
        <div className="px-1 py-1">
          <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--sat-faint)' }}>Sourdine pendant</p>
          <Item icon={<BellOffIcon size={15} />} label="8 heures" onClick={() => act({ mute: '8h' })} />
          <Item icon={<BellOffIcon size={15} />} label="1 semaine" onClick={() => act({ mute: '1w' })} />
          <Item icon={<BellOffIcon size={15} />} label="Toujours" onClick={() => act({ mute: 'always' })} />
        </div>
      ) : (
        <Item icon={<BellOffIcon size={15} />} label="Mettre en sourdine…" onClick={() => setMuteOpen(true)} />
      )}
      <Item icon={s?.favoriteAt ? <HeartOff size={15} /> : <Heart size={15} />}
        label={s?.favoriteAt ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => act({ favorite: !s?.favoriteAt })} />
      <Item icon={s?.archivedAt ? <UnarchiveIcon size={15} /> : <ArchiveIcon size={15} />}
        label={s?.archivedAt ? 'Désarchiver' : 'Archiver'} onClick={() => act({ archived: !s?.archivedAt })} />
    </div>
  );
}
