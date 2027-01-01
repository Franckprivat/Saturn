'use client';

import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Palette, RotateCcw, X } from 'lucide-react';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { compressImage } from '@/lib/media';
import { toast } from '@/components/Toast';
import { Spinner } from '@/components/Spinner';
import { WallpaperAdjuster } from '@/components/WallpaperAdjuster';
import { WALLPAPER_PRESETS, normalizeWallpaper, parseCustomWallpaper, wallpaperStyle } from '@/lib/wallpapers';
import { bubbleGradient } from '@/lib/convPrefs';
import { CHAT_COLORS, CHAT_THEMES, SOLID_WALLPAPERS, colorLabel, matchTheme } from '@/lib/chatThemes';
import { useChatStore, type ConversationSettings } from '@/store/chatStore';
import { useChatThemeStore } from '@/store/chatThemeStore';

const SATURN_BUBBLE = 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))';

/**
 * Aperçu d'un thème : le fond, un message reçu et un message envoyé dans la
 * couleur choisie. Sert d'aperçu en grand et de vignette.
 */
export function ThemePreview({ wallpaper, bubble, compact, className }: {
  wallpaper: string | null; bubble: string | null; compact?: boolean; className?: string;
}) {
  const sent = bubbleGradient(bubble ?? undefined) ?? SATURN_BUBBLE;
  return (
    <div className={`relative overflow-hidden flex flex-col justify-center ${compact ? 'gap-1 px-2' : 'gap-2.5 px-4 py-6'} ${className ?? ''}`}
      style={{ background: 'var(--sat-main)', ...wallpaperStyle(wallpaper) }}>
      {!compact && (
        <span className="self-center px-2.5 py-0.5 rounded-md text-[10px] font-semibold shadow-sm"
          style={{ background: 'var(--sat-surface)', color: 'var(--sat-muted)' }}>Aujourd’hui</span>
      )}
      <span className={`self-start rounded-2xl rounded-bl-md shadow-sm ${compact ? 'h-2.5 w-[55%]' : 'max-w-[75%] px-3 py-2 text-[13px]'}`}
        style={{ background: 'var(--sat-surface)', color: 'var(--sat-text)' }}>
        {!compact && 'Salut ! Tu as vu le nouveau thème ?'}
      </span>
      <span className={`self-end rounded-2xl rounded-br-md shadow-sm text-white ${compact ? 'h-2.5 w-[45%]' : 'max-w-[75%] px-3 py-2 text-[13px]'}`}
        style={{ background: sent }}>
        {!compact && (
          <>Oui, il est superbe <span className="opacity-80 text-[10px] ml-1">17:35 ✓✓</span></>
        )}
      </span>
    </div>
  );
}

function Tile({ active, label, onClick, children, className, style }: {
  active: boolean; label: string; onClick: () => void; children?: React.ReactNode;
  className?: string; style?: React.CSSProperties;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} title={label} aria-label={label}
      className={`relative overflow-hidden rounded-xl transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none ${className ?? ''}`}
      style={{
        boxShadow: active ? '0 0 0 2px var(--sat-surface), 0 0 0 4px var(--sat-accent)' : 'inset 0 0 0 1px var(--sat-border-2)',
        ...style,
      }}>
      {children}
      {active && (
        <span className="absolute top-1 right-1 w-4 h-4 rounded-full flex items-center justify-center text-white"
          style={{ background: 'var(--sat-accent)' }}>
          <Check size={10} strokeWidth={4} />
        </span>
      )}
    </button>
  );
}

type Tab = 'themes' | 'color' | 'wallpaper';
type WallTab = 'illustrated' | 'solid' | 'photos';

/**
 * « Thème de la discussion », sur le modèle de WhatsApp.
 * - Avec `conversationId` : thème de cette discussion (pour soi seul), ou
 *   retour au thème par défaut.
 * - Sans : thème par défaut de toutes les discussions.
 */
export function ChatThemeDialog({ conversationId, title, onClose }: {
  conversationId?: string; title?: string; onClose: () => void;
}) {
  const conv = useChatStore((s) => (conversationId ? s.conversations.find((c) => c.id === conversationId) : undefined));
  const patchConversation = useChatStore((s) => s.patchConversation);
  const defaults = useChatThemeStore();
  const perChat = !!conversationId;
  const startWallpaper = perChat ? conv?.mySettings?.themeWallpaper ?? null : defaults.wallpaper;
  const startBubble = perChat ? conv?.mySettings?.themeBubble ?? null : defaults.bubble;
  /** Discussion qui suit le thème par défaut (rien de personnalisé). */
  const [followDefault, setFollowDefault] = useState(perChat && !startWallpaper && !startBubble);
  const [wallpaper, setWallpaper] = useState<string | null>(normalizeWallpaper(startWallpaper));
  const [bubble, setBubble] = useState<string | null>(startBubble);
  const [tab, setTab] = useState<Tab>('themes');
  const [wallTab, setWallTab] = useState<WallTab>(() =>
    startWallpaper?.startsWith('color:') ? 'solid' : startWallpaper?.startsWith('url:') ? 'photos' : 'illustrated');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (!defaults.loaded) defaults.load().catch(() => {}); }, [defaults]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Ce qui s'affiche : le thème par défaut tant que la discussion le suit
  const shownWallpaper = followDefault ? defaults.wallpaper : wallpaper;
  const shownBubble = followDefault ? defaults.bubble : bubble;
  const activeTheme = followDefault ? undefined : matchTheme(wallpaper, bubble);

  const pick = (patch: { wallpaper?: string | null; bubble?: string | null }) => {
    if (followDefault) {
      // On part du thème par défaut pour ne changer que ce qui est choisi
      setWallpaper(patch.wallpaper !== undefined ? patch.wallpaper : defaults.wallpaper);
      setBubble(patch.bubble !== undefined ? patch.bubble : defaults.bubble);
      setFollowDefault(false);
      return;
    }
    if (patch.wallpaper !== undefined) setWallpaper(patch.wallpaper);
    if (patch.bubble !== undefined) setBubble(patch.bubble);
  };

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('Choisis une image', 'error'); return; }
    setUploading(true);
    try {
      const { file: optimized } = await compressImage(file);
      const fd = new FormData();
      fd.append('file', optimized);
      const res = await api.post('/upload', fd);
      pick({ wallpaper: `url:${res.data.url}` });
    } catch (err) {
      toast(apiErrorMessage(err, 'Import de l’image impossible'), 'error');
    } finally { setUploading(false); }
  };

  const save = async (reset = false) => {
    setSaving(true);
    try {
      const w = reset || followDefault ? null : wallpaper;
      const b = reset || followDefault ? null : bubble;
      if (perChat && conversationId) {
        const { data } = await api.patch<ConversationSettings>(`/conversations/${conversationId}/settings`, { themeWallpaper: w, themeBubble: b });
        patchConversation(conversationId, { mySettings: data });
      } else {
        await defaults.saveDefault(w, b);
      }
      toast(reset ? (perChat ? 'Thème par défaut rétabli' : 'Thème Saturn rétabli') : 'Thème appliqué', 'success');
      onClose();
    } catch (err) {
      toast(apiErrorMessage(err, 'Enregistrement impossible'), 'error');
    } finally { setSaving(false); }
  };

  const custom = parseCustomWallpaper(shownWallpaper);
  const TAB = (t: Tab, label: string) => (
    <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
      className="flex-1 py-2 rounded-xl text-[13px] font-semibold transition"
      style={{ background: tab === t ? 'var(--sat-surface)' : 'transparent', color: tab === t ? 'var(--sat-text)' : 'var(--sat-muted)', boxShadow: tab === t ? '0 1px 2px rgba(0,0,0,0.08)' : 'none' }}>
      {label}
    </button>
  );
  const WALLTAB = (t: WallTab, label: string) => (
    <button key={t} onClick={() => setWallTab(t)} aria-pressed={wallTab === t}
      className="px-3 py-1 rounded-full text-[12px] font-semibold transition"
      style={{ background: wallTab === t ? 'color-mix(in srgb, var(--sat-accent) 16%, transparent)' : 'var(--sat-hover)', color: wallTab === t ? 'var(--sat-accent)' : 'var(--sat-muted)' }}>
      {label}
    </button>
  );

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={onClose} role="dialog" aria-modal="true" aria-label={perChat ? 'Thème de la discussion' : 'Thème par défaut des discussions'}>
      <div className="w-full sm:max-w-3xl max-h-[92dvh] flex flex-col sm:flex-row overflow-hidden rounded-t-3xl sm:rounded-3xl shadow-2xl"
        style={{ background: 'var(--sat-surface)', color: 'var(--sat-text)', border: '1px solid var(--sat-border-2)' }}
        onClick={(e) => e.stopPropagation()}>

        {/* Aperçu */}
        <div className="sm:w-[42%] flex-shrink-0 flex flex-col" style={{ borderRight: '1px solid var(--sat-border)' }}>
          <div className="flex items-center gap-3 px-5 pt-5 pb-3">
            <span className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'var(--sat-hover)', color: 'var(--sat-accent)' }}>
              <Palette size={18} />
            </span>
            <div className="flex-1 min-w-0">
              <h3 className="text-[17px] font-extrabold leading-tight">{perChat ? 'Thème de la discussion' : 'Thème par défaut'}</h3>
              <p className="text-[12.5px] truncate" style={{ color: 'var(--sat-muted)' }}>
                {perChat ? (title ? `Seulement pour ${title}, et visible par toi seul` : 'Visible par toi seul') : 'Pour toutes tes discussions'}
              </p>
            </div>
            <button onClick={onClose} aria-label="Fermer" className="sm:hidden w-9 h-9 rounded-full flex items-center justify-center hover:bg-[var(--sat-hover)]">
              <X size={19} />
            </button>
          </div>
          <div className="px-5 pb-4 sm:flex-1">
            <ThemePreview wallpaper={shownWallpaper} bubble={shownBubble}
              className="h-40 sm:h-full sm:min-h-[320px] rounded-2xl" />
          </div>
          <p className="hidden sm:block px-5 pb-5 text-[12px]" style={{ color: 'var(--sat-faint)' }}>
            {followDefault ? 'Cette discussion suit ton thème par défaut.' : `${activeTheme?.label ?? 'Personnalisé'} · messages ${colorLabel(shownBubble)}`}
          </p>
        </div>

        {/* Choix */}
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="hidden sm:flex justify-end px-3 pt-3">
            <button onClick={onClose} aria-label="Fermer" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[var(--sat-hover)]">
              <X size={19} />
            </button>
          </div>
          <div className="px-5">
            <div role="tablist" className="flex gap-1 p-1 rounded-2xl" style={{ background: 'var(--sat-hover)' }}>
              {TAB('themes', 'Thèmes')}
              {TAB('color', 'Couleur des messages')}
              {TAB('wallpaper', 'Fond d’écran')}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
            {tab === 'themes' && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {perChat && (
                  <div className="flex flex-col gap-1.5">
                    <Tile active={followDefault} label="Thème par défaut" onClick={() => setFollowDefault(true)} className="aspect-[3/4]">
                      <ThemePreview wallpaper={defaults.wallpaper} bubble={defaults.bubble} compact className="!absolute inset-0" />
                    </Tile>
                    <span className="text-[11.5px] font-medium text-center truncate">Par défaut</span>
                  </div>
                )}
                {CHAT_THEMES.map((t) => (
                  <div key={t.id} className="flex flex-col gap-1.5">
                    <Tile active={activeTheme?.id === t.id} label={t.label} className="aspect-[3/4]"
                      onClick={() => { setFollowDefault(false); setWallpaper(t.wallpaper); setBubble(t.bubble); }}>
                      <ThemePreview wallpaper={t.wallpaper} bubble={t.bubble} compact className="!absolute inset-0" />
                    </Tile>
                    <span className="text-[11.5px] font-medium text-center truncate">{t.label}</span>
                  </div>
                ))}
              </div>
            )}

            {tab === 'color' && (
              <div className="grid grid-cols-6 sm:grid-cols-8 gap-3">
                <Tile active={!followDefault && !bubble} label="Couleur de Saturn" onClick={() => pick({ bubble: null })}
                  className="aspect-square !rounded-full" style={{ background: SATURN_BUBBLE }} />
                {CHAT_COLORS.map((c) => (
                  <Tile key={c.id} active={!followDefault && bubble?.toUpperCase() === c.value.toUpperCase()} label={c.label}
                    onClick={() => pick({ bubble: c.value })}
                    className="aspect-square !rounded-full" style={{ background: bubbleGradient(c.value) }} />
                ))}
              </div>
            )}

            {tab === 'wallpaper' && (
              <div className="space-y-3">
                <div className="flex gap-1.5 flex-wrap">
                  {WALLTAB('illustrated', 'Illustrés')}
                  {WALLTAB('solid', 'Couleurs unies')}
                  {WALLTAB('photos', 'Mes photos')}
                </div>
                {wallTab === 'illustrated' && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    <Tile active={!followDefault && !wallpaper} label="Fond Saturn" onClick={() => pick({ wallpaper: null })}
                      className="aspect-[3/4]" style={{ background: 'var(--sat-main)' }}>
                      <span className="text-[10px] font-bold" style={{ color: 'var(--sat-muted)' }}>Saturn</span>
                    </Tile>
                    {WALLPAPER_PRESETS.map((p) => (
                      <Tile key={p.id} active={!followDefault && wallpaper === `preset:${p.id}`} label={p.label}
                        onClick={() => pick({ wallpaper: `preset:${p.id}` })}
                        className="aspect-[3/4]" style={wallpaperStyle(`preset:${p.id}`)} />
                    ))}
                  </div>
                )}
                {wallTab === 'solid' && (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                    {SOLID_WALLPAPERS.map((s) => (
                      <Tile key={s.color} active={!followDefault && wallpaper === `color:${s.color}`} label={s.label}
                        onClick={() => pick({ wallpaper: `color:${s.color}` })}
                        className="aspect-[3/4]" style={{ background: s.color }} />
                    ))}
                  </div>
                )}
                {wallTab === 'photos' && (
                  <div className="space-y-3">
                    <button onClick={() => fileRef.current?.click()} disabled={uploading}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-semibold transition hover:bg-[var(--sat-active)] disabled:opacity-60"
                      style={{ background: 'var(--sat-hover)', border: '1.5px dashed var(--sat-border-2)' }}>
                      {uploading ? <Spinner size={14} /> : <ImagePlus size={17} />}
                      {custom ? 'Choisir une autre photo' : 'Choisir une photo'}
                    </button>
                    {custom && shownWallpaper && (
                      <WallpaperAdjuster value={shownWallpaper} bubble={bubbleGradient(shownBubble ?? undefined)}
                        onChange={(w) => pick({ wallpaper: w })} />
                    )}
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={upload} />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex gap-2" style={{ borderTop: '1px solid var(--sat-border)' }}>
            <button onClick={() => save(true)} disabled={saving}
              className="mt-3 flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl text-sm font-bold transition hover:bg-[var(--sat-active)] disabled:opacity-50"
              style={{ background: 'var(--sat-hover)', color: 'var(--sat-text)' }}>
              <RotateCcw size={15} /> Réinitialiser
            </button>
            <button onClick={() => save(false)} disabled={saving || uploading}
              className="mt-3 flex-1 py-3 rounded-2xl text-sm font-bold text-white transition disabled:opacity-50"
              style={{ background: bubbleGradient(shownBubble ?? undefined) ?? SATURN_BUBBLE }}>
              {saving ? 'Enregistrement…' : 'Appliquer le thème'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
