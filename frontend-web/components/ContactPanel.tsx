'use client';

import { Flag } from 'lucide-react';
import { ReportDialog } from '@/components/ReportDialog';
import { useEffect, useRef, useState } from 'react';
import { DisappearingSetting } from '@/components/chat/DisappearingSetting';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { Avatar } from '@/components/Avatar';
import { Spinner } from '@/components/Spinner';
import { WALLPAPER_PRESETS, normalizeWallpaper, wallpaperStyle } from '@/lib/wallpapers';
import { WallpaperAdjuster } from './WallpaperAdjuster';
import { BUBBLE_COLORS, bubbleGradient, convAccentStyle, getConvPrefs, setConvPrefs, type ConvPrefs } from '@/lib/convPrefs';
import { usePresenceStore, formatLastSeen } from '@/store/presenceStore';
import { toast } from '@/components/Toast';
import { ConversationShortcuts, PanelTab, SharedFilesList, SharedMediaGrid, splitAttachments, type SharedAttachment } from '@/components/chat/SharedMedia';
import { apiErrorMessage } from '@/lib/errors';
import { useChatStore } from '@/store/chatStore';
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
  /** Notifie la page que les préférences (fond / couleur) ont changé. */
  onPrefsChange: (prefs: ConvPrefs) => void;
  onClose: () => void;
  /** Ouvre la recherche dans la discussion (rangée ici plutôt que dans l'en-tête). */
  onSearch?: () => void;
  /** Ouvre la liste des messages importants de la discussion. */
  onShowStarred?: () => void;
  /** Amis proposés pour « Créer un groupe avec… ». */
  friends?: ContactPanelProps['contact'][];
}

type Section = 'infos' | 'medias' | 'fichiers';

// Couleur du thème, figée sur <aside> avant que la couleur de la conversation ne la remplace dans le contenu.
const THEME_GRADIENT = 'linear-gradient(135deg,var(--theme-accent,var(--sat-accent)),var(--theme-accent2,var(--sat-accent2)))';

function CheckIcon({ color = '#fff' }: { color?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
  );
}

/** Pastille ronde de couleur de bulles. */
function Swatch({ label, active, background, onClick }: {
  label: string; active: boolean; background: string; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} aria-pressed={active}
      className="w-full max-w-8 aspect-square mx-auto rounded-full flex items-center justify-center transition-transform duration-150 hover:scale-105 focus-visible:outline-none"
      style={{
        background,
        boxShadow: active
          ? '0 0 0 2px var(--sat-panel), 0 0 0 4px var(--sat-text)'
          : 'inset 0 0 0 1px rgba(0,0,0,0.08)',
      }}>
      {active && <CheckIcon />}
    </button>
  );
}

/** Vignette de fond d'écran (format portrait, comme un écran de discussion). */
function WallpaperTile({ label, active, style, onClick, children, dashed, disabled }: {
  label: string; active: boolean; style: React.CSSProperties; onClick: () => void;
  children?: React.ReactNode; dashed?: boolean; disabled?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} aria-pressed={active} disabled={disabled}
      className="relative aspect-[3/4] rounded-xl overflow-hidden flex items-center justify-center transition-transform duration-150 hover:-translate-y-0.5 disabled:opacity-60"
      style={{
        ...style,
        border: dashed ? '1.5px dashed var(--sat-border-2)' : 'none',
        boxShadow: active
          ? '0 0 0 2px var(--sat-panel), 0 0 0 4px var(--sat-accent)'
          : dashed ? 'none' : 'inset 0 0 0 1px var(--sat-border-2)',
      }}>
      {children}
      {active && (
        <span className="absolute top-1 right-1 w-4 h-4 rounded-full flex items-center justify-center"
          style={{ background: 'var(--sat-accent)' }}>
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="4"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
        </span>
      )}
    </button>
  );
}

const SOCIAL_LABELS: Record<string, string> = {
  github: 'GitHub', twitter: 'X / Twitter', instagram: 'Instagram',
  linkedin: 'LinkedIn', website: 'Site web', youtube: 'YouTube',
};

/**
 * Panneau contact façon WhatsApp : ouvert en cliquant sur le profil dans un DM.
 * Bio publique + réglages LOCAUX (surnom, fond, couleur des bulles) qui
 * n'affectent que toi — jamais l'autre utilisateur.
 */
export function ContactPanel({
  conversationId, currentUserId, contact, online, alias, onAliasChange, onPrefsChange, onClose, onSearch, onShowStarred, friends = [],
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
  /** Réglages enregistrés (appliqués à la conversation). */
  const [saved, setSaved] = useState<ConvPrefs>(() => getConvPrefs(currentUserId, conversationId));
  /** Brouillon affiché dans le panneau : appliqué seulement avec « Mettre à jour ». */
  const [prefs, setPrefs] = useState<ConvPrefs>(saved);
  const [justSaved, setJustSaved] = useState(false);
  const currentWallpaper = normalizeWallpaper(prefs.wallpaper);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'block' | 'unfriend' | null>(null);
  const [showReport, setShowReport] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [section, setSection] = useState<Section>('infos');
  const [attachments, setAttachments] = useState<SharedAttachment[] | null>(null);

  // Photos, vidéos et fichiers échangés (joints à la conversation détaillée)
  useEffect(() => {
    setAttachments(null);
    api.get(`/conversations/${conversationId}`)
      .then((r) => setAttachments(r.data?.messages ?? []))
      .catch(() => setAttachments([]));
  }, [conversationId]);
  const shared = splitAttachments(attachments ?? []);

  useEffect(() => {
    api.get(`/users/${contact.id}`)
      .then((r) => setProfile(r.data))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [contact.id]);

  const applyPrefs = (patch: Partial<ConvPrefs>) => {
    setJustSaved(false);
    setPrefs((p) => ({ ...p, ...patch }));
  };

  const dirty = (prefs.bubble ?? null) !== (saved.bubble ?? null)
    || (prefs.wallpaper ?? null) !== (saved.wallpaper ?? null);

  const commitPrefs = () => {
    setConvPrefs(currentUserId, conversationId, { bubble: prefs.bubble, wallpaper: prefs.wallpaper ?? undefined });
    const next = getConvPrefs(currentUserId, conversationId);
    setSaved(next);
    setPrefs(next);
    onPrefsChange(next);
    setJustSaved(true);
  };

  const resetDraft = () => { setPrefs(saved); setUploadError(''); };

  useEffect(() => {
    if (!justSaved) return;
    const t = setTimeout(() => setJustSaved(false), 2200);
    return () => clearTimeout(t);
  }, [justSaved]);

  const saveAlias = () => onAliasChange(aliasInput.trim());

  const handleWallpaperUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setUploadError('Choisis une image.'); return; }
    if (file.size > 10 * 1024 * 1024) { setUploadError('Image trop lourde (10 Mo max).'); return; }
    setUploading(true);
    setUploadError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/upload', fd);
      applyPrefs({ wallpaper: `url:${res.data.url}` });
    } catch { setUploadError('Erreur lors de l\'upload.'); }
    finally { setUploading(false); }
  };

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
  const customActive = !!prefs.wallpaper?.startsWith('url:');
  const activeColorLabel = BUBBLE_COLORS.find((c) => c.value === prefs.bubble)?.label ?? 'Thème';
  const activeWallpaperLabel = !prefs.wallpaper
    ? 'Par défaut'
    : customActive
      ? 'Image perso'
      : WALLPAPER_PRESETS.find((p) => `preset:${p.id}` === currentWallpaper)?.label ?? 'Par défaut';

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

      <div style={convAccentStyle(saved.bubble)}>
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

        {/* Apparence : aperçu + couleur + fond */}
        <div className="space-y-4">
          {/* Aperçu en direct */}
          <div className="relative h-28 rounded-2xl overflow-hidden px-3 py-3 flex flex-col justify-center gap-1.5"
            style={{ background: 'var(--sat-main)', ...wallpaperStyle(prefs.wallpaper), border: '1px solid var(--sat-border-2)' }}>
            <span className="self-start max-w-[70%] px-3 py-1.5 rounded-2xl rounded-bl-md text-xs shadow-sm"
              style={{ background: 'var(--sat-surface)', color: 'var(--sat-text)' }}>Salut, ça va ?</span>
            <span className="self-end max-w-[70%] px-3 py-1.5 rounded-2xl rounded-br-md text-xs text-white shadow-sm"
              style={{ background: bubbleGradient(prefs.bubble) ?? THEME_GRADIENT }}>Oui et toi ?</span>
          </div>

          {/* Couleur de la conversation */}
          <div>
            <div className="flex items-baseline justify-between mb-2.5">
              <p className={SECTION + ' !mb-0'} style={{ color: 'var(--sat-muted)' }}>Couleur de la conversation</p>
              <span className="text-[11px] font-semibold" style={{ color: 'var(--sat-text)' }}>{activeColorLabel}</span>
            </div>
            <div className="grid grid-cols-9 gap-1.5">
              <Swatch label="Couleur du thème" active={!prefs.bubble} background={THEME_GRADIENT}
                onClick={() => applyPrefs({ bubble: undefined })} />
              {BUBBLE_COLORS.map((c) => (
                <Swatch key={c.id} label={c.label} active={prefs.bubble === c.value}
                  background={bubbleGradient(c.value) ?? ''} onClick={() => applyPrefs({ bubble: c.value })} />
              ))}
            </div>
          </div>

          {/* Fond de cette conversation */}
          <div>
            <div className="flex items-baseline justify-between mb-2.5">
              <p className={SECTION + ' !mb-0'} style={{ color: 'var(--sat-muted)' }}>Fond de cette conversation</p>
              <span className="text-[11px] font-semibold" style={{ color: 'var(--sat-text)' }}>{activeWallpaperLabel}</span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              <WallpaperTile label="Par défaut" active={!prefs.wallpaper}
                style={{ background: 'var(--sat-main)' }} onClick={() => applyPrefs({ wallpaper: undefined })}>
                <span className="text-[9px] font-bold" style={{ color: 'var(--sat-muted)' }}>Défaut</span>
              </WallpaperTile>
              {WALLPAPER_PRESETS.map((p) => (
                <WallpaperTile key={p.id} label={p.label} active={currentWallpaper === `preset:${p.id}`}
                  style={{ background: p.css }}
                  onClick={() => applyPrefs({ wallpaper: `preset:${p.id}` })} />
              ))}
              <WallpaperTile label={customActive ? 'Changer l\'image' : 'Importer une image'} active={customActive}
                dashed={!customActive} disabled={uploading}
                style={customActive ? wallpaperStyle(prefs.wallpaper) : { background: 'transparent' }}
                onClick={() => fileRef.current?.click()}>
                {uploading ? <Spinner size={14} /> : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={customActive ? '#fff' : 'var(--sat-muted)'}
                    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {customActive
                      ? <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>
                      : <><path d="M12 5v14" /><path d="M5 12h14" /></>}
                  </svg>
                )}
              </WallpaperTile>
            </div>
            {customActive && prefs.wallpaper && (
              <div className="mt-2.5">
                <WallpaperAdjuster value={prefs.wallpaper} bubble={bubbleGradient(prefs.bubble)}
                  onChange={(wallpaper) => applyPrefs({ wallpaper })} />
              </div>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleWallpaperUpload} />
            {uploadError && <p className="text-[11px] mt-1.5" style={{ color: '#EF4444' }}>{uploadError}</p>}
          </div>

          {/* Validation */}
          <div className="flex gap-2">
            {dirty && (
              <button type="button" onClick={resetDraft}
                className="px-4 py-2.5 rounded-xl text-xs font-bold transition"
                style={{ background: 'var(--sat-hover)', color: 'var(--sat-text)', border: '1px solid var(--sat-border-2)' }}>
                Annuler
              </button>
            )}
            <button type="button" onClick={commitPrefs} disabled={!dirty || uploading}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white transition flex items-center justify-center gap-1.5 disabled:cursor-default"
              style={{
                background: dirty ? (bubbleGradient(prefs.bubble) ?? THEME_GRADIENT) : 'var(--sat-active)',
                color: dirty ? '#fff' : justSaved ? 'var(--sat-text)' : 'var(--sat-faint)',
              }}>
              {justSaved && !dirty ? <><CheckIcon color="currentColor" /> Mis à jour</> : 'Mettre à jour'}
            </button>
          </div>
        </div>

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
                  style={{ background: '#EF4444' }}>Confirmer</button>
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
                style={{ background: 'rgba(239,68,68,0.08)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.2)' }}>
                Bloquer
              </button>
              <button onClick={() => setShowReport(true)}
                className="w-full py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
                style={{ background: 'transparent', color: '#EF4444' }}>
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
