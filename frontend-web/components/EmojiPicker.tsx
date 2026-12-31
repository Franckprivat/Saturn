'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock, Search, X } from 'lucide-react';
import { EMOJI_GROUPS } from '@/lib/emoji/catalog';
import { addRecentEmoji, getRecentEmojis } from '@/lib/emoji/recents';
import { normalizeSearch } from '@/lib/emoji/fluent';
import { FluentEmoji } from '@/components/emoji/FluentEmoji';

/** Nom de chaque émoji du catalogue, pour l'aperçu et les récents. */
const LABELS = new Map<string, string>();
for (const g of EMOJI_GROUPS) for (const [e, label] of g.emojis) LABELS.set(e, label);

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
  /**
   * composer : au-dessus de la zone de saisie (défaut) ;
   * center : au centre de l'écran, pour choisir une réaction.
   */
  placement?: 'composer' | 'center';
  /** Garder le sélecteur ouvert après un choix (insertion de plusieurs émojis). */
  keepOpen?: boolean;
}

/**
 * Sélecteur d'émojis Fluent : récents, catégories et recherche en français.
 * Les images ne sont chargées que pour la catégorie affichée.
 */
export function EmojiPicker({ onSelect, onClose, placement = 'composer', keepOpen = false }: EmojiPickerProps) {
  // Le sélecteur n'est rendu que dans le navigateur (chargé sans rendu serveur)
  const [recents, setRecents] = useState<string[]>(() => getRecentEmojis());
  const [tab, setTab] = useState<string>(() => (recents.length ? 'recent' : EMOJI_GROUPS[0].key));
  const [search, setSearch] = useState('');
  const [hover, setHover] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // Sur ordinateur, la recherche a le focus dès l'ouverture
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) searchRef.current?.focus();
  }, []);

  const query = normalizeSearch(search);
  const results = useMemo(() => {
    if (!query) return null;
    const words = query.split(/\s+/);
    const out: string[] = [];
    for (const g of EMOJI_GROUPS) {
      for (const [e, , keywords] of g.emojis) {
        if (e === search.trim() || words.every((w) => keywords.includes(w))) out.push(e);
        if (out.length >= 160) return out;
      }
    }
    return out;
  }, [query, search]);

  const group = EMOJI_GROUPS.find((g) => g.key === tab);
  const shown: string[] = results ?? (tab === 'recent' ? recents : group?.emojis.map(([e]) => e) ?? []);
  const title = results ? `Résultats pour « ${search.trim()} »` : tab === 'recent' ? 'Récents' : group?.label ?? '';

  const choose = (emoji: string) => {
    addRecentEmoji(emoji);
    onSelect(emoji);
    if (keepOpen) setRecents(getRecentEmojis());
    else onClose();
  };

  const openTab = (key: string) => {
    setTab(key);
    setSearch('');
    gridRef.current?.scrollTo({ top: 0 });
  };

  const panel = (
    <div
      ref={ref}
      role="dialog"
      aria-label="Choisir un émoji"
      className={
        placement === 'center'
          ? 'sat-emoji-picker relative w-[min(420px,calc(100vw-24px))] rounded-2xl overflow-hidden flex flex-col'
          : 'sat-emoji-picker fixed left-2 right-2 bottom-[calc(72px+env(safe-area-inset-bottom))] md:absolute md:bottom-14 md:left-0 md:right-auto md:w-[400px] md:max-w-[90vw] z-50 rounded-2xl overflow-hidden flex flex-col'
      }
      style={{
        background: 'var(--sat-surface)',
        border: '1px solid var(--sat-border-2)',
        boxShadow: '0 18px 50px rgba(60, 52, 40, 0.18)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Recherche */}
      <div className="px-3 pt-3 pb-2">
        <label className="flex items-center gap-2 rounded-xl px-3 py-2"
          style={{ background: 'var(--sat-hover)', border: '1px solid var(--sat-border)' }}>
          <Search size={15} style={{ color: 'var(--sat-faint)' }} />
          <input
            ref={searchRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher : cœur, rire, chat…"
            className="flex-1 bg-transparent text-sm focus:outline-none min-w-0"
            style={{ color: 'var(--sat-text)', outline: 'none', boxShadow: 'none', border: 0 }}
          />
          {search && (
            <button aria-label="Effacer la recherche" onClick={() => setSearch('')} style={{ color: 'var(--sat-faint)' }}>
              <X size={14} />
            </button>
          )}
        </label>
      </div>

      {/* Catégories */}
      <div className="flex overflow-x-auto scrollbar-none px-2 gap-0.5" style={{ borderBottom: '1px solid var(--sat-border)' }}>
        <TabButton active={!results && tab === 'recent'} label="Récents" onClick={() => openTab('recent')}>
          <Clock size={18} style={{ color: 'var(--sat-muted)' }} />
        </TabButton>
        {EMOJI_GROUPS.map((g) => (
          <TabButton key={g.key} active={!results && tab === g.key} label={g.label} onClick={() => openTab(g.key)}>
            <FluentEmoji emoji={g.icon} size={20} />
          </TabButton>
        ))}
      </div>

      {/* Grille */}
      <div ref={gridRef} className="overflow-y-auto px-2 pb-2" style={{ height: 248 }}>
        <p className="sticky top-0 z-[1] px-1 pt-2 pb-1 text-[10px] uppercase tracking-widest font-semibold"
          style={{ color: 'var(--sat-faint)', background: 'var(--sat-surface)' }}>
          {title}
        </p>
        {shown.length > 0 ? (
          <div className="grid gap-0.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(40px, 1fr))' }}>
            {shown.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={LABELS.get(emoji) ?? emoji}
                title={LABELS.get(emoji)}
                onClick={() => choose(emoji)}
                onMouseEnter={() => setHover(emoji)}
                onMouseLeave={() => setHover((h) => (h === emoji ? null : h))}
                className="sat-emoji-cell flex items-center justify-center rounded-xl aspect-square"
              >
                <FluentEmoji emoji={emoji} size={30} />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-center text-xs py-10" style={{ color: 'var(--sat-faint)' }}>
            {results ? 'Aucun émoji trouvé' : 'Les émojis que vous utilisez apparaîtront ici.'}
          </p>
        )}
      </div>

      {/* Aperçu de l'émoji survolé */}
      <div className="hidden md:flex items-center gap-2 px-3 h-10" style={{ borderTop: '1px solid var(--sat-border)' }}>
        {hover ? (
          <>
            <FluentEmoji emoji={hover} size={24} />
            <span className="text-xs truncate" style={{ color: 'var(--sat-muted)' }}>{LABELS.get(hover)}</span>
          </>
        ) : (
          <span className="text-[11px]" style={{ color: 'var(--sat-faint)' }}>Émojis Fluent</span>
        )}
      </div>
    </div>
  );

  if (placement !== 'center') return panel;
  // Rendu dans <body> : rien autour (animation, débordement caché) ne le décale ni ne le coupe
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3" style={{ background: 'rgba(30, 26, 20, 0.28)' }}>
      {panel}
    </div>,
    document.body,
  );
}

function TabButton({ active, label, onClick, children }: {
  active: boolean; label: string; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className="flex-shrink-0 w-10 h-10 flex items-center justify-center transition"
      style={{
        borderBottom: `2px solid ${active ? 'var(--sat-accent)' : 'transparent'}`,
        opacity: active ? 1 : 0.55,
      }}
    >
      {children}
    </button>
  );
}
