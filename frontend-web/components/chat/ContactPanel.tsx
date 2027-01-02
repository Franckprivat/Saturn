'use client';

import { Flag } from 'lucide-react';
import { ReportDialog } from '@/components/moderation/ReportDialog';
import { useEffect, useState } from 'react';
import { DisappearingSetting } from '@/components/chat/DisappearingSetting';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import { usePresenceStore, formatLastSeen } from '@/store/presenceStore';
import { toast } from '@/components/ui/Toast';
import { ConversationShortcuts, PanelTab, SharedFilesList, SharedMediaGrid, splitAttachments, type SharedAttachment } from '@/components/chat/SharedMedia';
import { apiErrorMessage } from '@/lib/errors';
import { useChatStore } from '@/store/chatStore';
import { ChatThemeRow } from '@/components/chat/ChatThemeRow';
import { CommonGroupsSection, ContactActionsCard, ContactSettingsCard } from '@/components/chat/ContactExtras';

interface ContactPanelProps {
  conversationId: string;
  currentUserId: string;
  /** L'autre participant du DM. */
  contact: { id: string; nickname?: string | null; email?: string | null; image?: string | null; avatarColor?: string | null };
  online: boolean;
  /** Surnom local actuel (alias). */
  alias: string;
  onAliasChange: (alias: string) => void;
  onClose: () => void;
  /** Ouvre la recherche dans la discussion (rangée ici plutôt que dans l'en-tête). */
  onSearch?: () => void;
  /** Ouvre la liste des messages importants de la discussion. */
  onShowStarred?: () => void;
  /** Amis proposés pour « Créer un groupe avec… ». */
  friends?: ContactPanelProps['contact'][];
}

type Section = 'infos' | 'medias' | 'fichiers';

const SOCIAL_LABELS: Record<string, string> = {
  github: 'GitHub', twitter: 'X / Twitter', instagram: 'Instagram',
  linkedin: 'LinkedIn', website: 'Site web', youtube: 'YouTube',
};

/**
 * Panneau contact façon WhatsApp : ouvert en cliquant sur le profil dans un DM.
 * Bio publique + réglages qui n'affectent que toi (surnom, thème de la
 * discussion) — jamais l'autre utilisateur.
 */
export function ContactPanel({
  conversationId, currentUserId, contact, online, alias, onAliasChange, onClose, onSearch, onShowStarred, friends = [],
}: ContactPanelProps) {
  const router = useRouter();
  const conv = useChatStore((s) => s.conversations.find((c) => c.id === conversationId));
  const lastSeenLive = usePresenceStore((s) => s.lastSeenById[contact.id]);
  const [profile, setProfile] = useState<{
    bio?: string | null;
    lastSeenAt?: string | null;
    socialLinks?: Record<string, string> | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [aliasInput, setAliasInput] = useState(alias);
  const [confirmAction, setConfirmAction] = useState<'block' | 'unfriend' | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [section, setSection] = useState<Section>('infos');
  const [loadedAttachments, setAttachments] = useState<{ id: string; items: SharedAttachment[] } | null>(null);
  const attachments = loadedAttachments?.id === conversationId ? loadedAttachments.items : null;

  // Photos, vidéos et fichiers échangés (joints à la conversation détaillée)
  useEffect(() => {
    api.get(`/conversations/${conversationId}`)
      .then((r) => setAttachments({ id: conversationId, items: r.data?.messages ?? [] }))
      .catch(() => setAttachments({ id: conversationId, items: [] }));
  }, [conversationId]);
  const shared = splitAttachments(attachments ?? []);

  useEffect(() => {
    api.get(`/users/${contact.id}`)
      .then((r) => setProfile(r.data))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [contact.id]);

  const saveAlias = () => onAliasChange(aliasInput.trim());

  const blockContact = async () => {
    try {
      await api.post(`/friends/block/${contact.id}`);
      router.push('/friends');
    } catch (err) {
      toast(apiErrorMessage(err, 'Blocage impossible'), 'error');
    }
  };

  const unfriendContact = async () => {
    try {
      await api.delete(`/friends/${contact.id}`);
      router.push('/friends');
    } catch (err) {
      toast(apiErrorMessage(err, 'Suppression de l\'ami impossible'), 'error');
    }
  };

  const displayName = alias || contact.nickname || contact.email?.split('@')[0] || 'Contact';
  const socials = (profile?.socialLinks ?? {}) as Record<string, string>;
  const socialEntries = Object.entries(socials).filter(([, v]) => v?.trim());

  const SECTION = 'text-[10px] font-bold uppercase tracking-widest mb-2';
  return (
    <aside className="fixed inset-0 z-40 md:static md:z-auto flex flex-col flex-shrink-0 w-full md:w-80 overflow-y-auto"
      style={{ background: 'var(--sat-panel)', borderLeft: '1px solid var(--sat-border)', '--theme-accent': 'var(--sat-accent)', '--theme-accent2': 'var(--sat-accent2)' } as React.CSSProperties}>

      {/* Header */}
      <div className="h-14 md:h-12 px-4 flex items-center justify-between flex-shrink-0" style={{ borderBottom: '1px solid var(--sat-border)' }}>
        <span className="text-sm font-bold" style={{ color: 'var(--sat-text)' }}>Infos du contact</span>
        <button aria-label="Fermer" onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center transition"
          style={{ color: 'var(--sat-muted)' }}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--sat-hover)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}>✕</button>
      </div>

      <div>
      <div className="p-4 pb-3 space-y-4">
        {/* Identité */}
        <div className="flex flex-col items-center text-center gap-2 py-2">
          <div className="relative">
            <Avatar user={contact} size="lg" className="w-20 h-20 text-2xl" />
            <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full"
              style={{ background: online ? 'var(--sat-online)' : 'var(--sat-offline)', border: '2.5px solid var(--sat-panel)' }} />
          </div>
          <div>
            <p className="font-bold text-lg leading-tight" style={{ color: 'var(--sat-text)' }}>{displayName}</p>
            {alias && (
              <p className="text-[11px]" style={{ color: 'var(--sat-faint)' }}>@{contact.nickname || contact.email?.split('@')[0]}</p>
            )}
            <p className="text-xs mt-0.5" style={{ color: online ? 'var(--sat-online)' : 'var(--sat-muted)' }}>
              {online
                ? 'En ligne'
                : formatLastSeen(lastSeenLive ?? profile?.lastSeenAt) ?? 'Hors ligne'}
            </p>
          </div>
        </div>

        <ConversationShortcuts onSearch={onSearch} onShowStarred={onShowStarred} />
      </div>

      {/* Onglets */}
      <div role="tablist" className="flex sticky top-0 z-10" style={{ borderBottom: '1px solid var(--sat-border)', borderTop: '1px solid var(--sat-border)', background: 'var(--sat-panel)' }}>
        <PanelTab active={section === 'infos'} onClick={() => setSection('infos')}>Infos</PanelTab>
        <PanelTab active={section === 'medias'} onClick={() => setSection('medias')}>
          Médias{attachments ? ` (${shared.media.length})` : ''}
        </PanelTab>
        <PanelTab active={section === 'fichiers'} onClick={() => setSection('fichiers')}>
          Fichiers{attachments ? ` (${shared.files.length})` : ''}
        </PanelTab>
      </div>

      {section === 'medias' && <SharedMediaGrid items={shared.media} loading={!attachments} />}
      {section === 'fichiers' && <SharedFilesList items={shared.files} loading={!attachments} />}

      {section === 'infos' && (
      <div className="p-4 space-y-5">
        {/* Bio */}
        <div>
          <p className={SECTION} style={{ color: 'var(--sat-muted)' }}>Bio</p>
          {loading ? <Spinner size={14} /> : (
            <p className="text-sm leading-relaxed" style={{ color: profile?.bio ? 'var(--sat-text)' : 'var(--sat-faint)' }}>
              {profile?.bio || 'Aucune bio.'}
            </p>
          )}
          {socialEntries.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {socialEntries.map(([k, url]) => (
                <a key={k} href={url} target="_blank" rel="noreferrer"
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold transition hover:opacity-80"
                  style={{ background: 'var(--sat-hover)', color: 'var(--sat-accent)', border: '1px solid var(--sat-border-2)' }}>
                  {SOCIAL_LABELS[k] || k}
                </a>
              ))}
            </div>
          )}
        </div>

        {conv && <ContactSettingsCard conv={conv} />}

        {/* Surnom local */}
        <div>
          <p className={SECTION} style={{ color: 'var(--sat-muted)' }}>Surnom</p>
          <div className="flex gap-2">
            <input value={aliasInput} onChange={(e) => setAliasInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') saveAlias(); }}
              placeholder={contact.nickname || 'Surnom…'}
              className="flex-1 px-3 py-2 rounded-xl text-sm focus:outline-none min-w-0"
              style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }} />
            <button onClick={saveAlias}
              className="px-3 py-2 rounded-xl text-xs font-bold transition text-white flex-shrink-0"
              style={{ background: 'var(--sat-accent)' }}>OK</button>
          </div>
        </div>

        <DisappearingSetting conversationId={conversationId} />

        <ChatThemeRow conversationId={conversationId} title={displayName} />

        <CommonGroupsSection contact={contact} contactName={displayName} currentUserId={currentUserId} friends={friends} />

        {conv && <ContactActionsCard conv={conv} contact={contact} contactName={displayName} currentUserId={currentUserId} />}

        {/* Zone dangereuse */}
        <div className="pt-1 space-y-2" style={{ borderTop: '1px solid var(--sat-border)' }}>
          {confirmAction ? (
            <div className="pt-3 space-y-2">
              <p className="text-xs font-semibold" style={{ color: 'var(--sat-text)' }}>
                {confirmAction === 'block'
                  ? `Bloquer ${displayName} ? Vous ne pourrez plus vous écrire.`
                  : `Retirer ${displayName} de tes amis ?`}
              </p>
              <div className="flex gap-2">
                <button onClick={confirmAction === 'block' ? blockContact : unfriendContact}
                  className="flex-1 py-2 rounded-xl text-xs font-bold text-white transition"
                  style={{ background: '#B3261E' }}>Confirmer</button>
                <button onClick={() => setConfirmAction(null)}
                  className="flex-1 py-2 rounded-xl text-xs font-bold transition"
                  style={{ background: 'var(--sat-hover)', color: 'var(--sat-text)' }}>Annuler</button>
              </div>
            </div>
          ) : (
            <div className="pt-3 space-y-2">
              <button onClick={() => setConfirmAction('unfriend')}
                className="w-full py-2 rounded-xl text-xs font-bold transition"
                style={{ background: 'var(--sat-hover)', color: 'var(--sat-text)', border: '1px solid var(--sat-border-2)' }}>
                Retirer des amis
              </button>
              <button onClick={() => setConfirmAction('block')}
                className="w-full py-2 rounded-xl text-xs font-bold transition"
                style={{ background: 'rgba(239,68,68,0.08)', color: '#B3261E', border: '1px solid rgba(239,68,68,0.2)' }}>
                Bloquer
              </button>
              <button onClick={() => setShowReport(true)}
                className="w-full py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
                style={{ background: 'transparent', color: '#B3261E' }}>
                <Flag size={13} strokeWidth={2.4} /> Signaler {displayName}
              </button>
            </div>
          )}
        </div>
      </div>
      )}
      </div>
      {showReport && (
        <ReportDialog
          target={{ type: 'USER', label: displayName, userId: contact.id }}
          followUp={{ label: `Bloquer ${displayName}`, run: blockContact }}
          onClose={() => setShowReport(false)} />
      )}
    </aside>
  );
}
