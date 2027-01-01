'use client';

import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useChatThemeStore } from '@/store/chatThemeStore';
import { colorLabel, themeLabel } from '@/lib/chatThemes';
import { ChatThemeDialog, ThemePreview } from './ChatThemeDialog';

/** Réglages > Apparence : thème par défaut de toutes les discussions. */
export function DefaultThemeRow() {
  const defaults = useChatThemeStore();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!defaults.loaded) defaults.load().catch(() => {}); }, [defaults]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="w-full flex items-center gap-3 p-3 rounded-2xl text-left transition hover:bg-[var(--sat-hover)]"
        style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}>
        <ThemePreview wallpaper={defaults.wallpaper} bubble={defaults.bubble} compact className="w-12 h-16 rounded-lg flex-shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold" style={{ color: 'var(--sat-text)' }}>Thème par défaut des discussions</span>
          <span className="block text-xs truncate" style={{ color: 'var(--sat-muted)' }}>
            {themeLabel(defaults.wallpaper, defaults.bubble)} · messages {colorLabel(defaults.bubble)}
          </span>
        </span>
        <ChevronRight size={17} style={{ color: 'var(--sat-faint)' }} />
      </button>
      {open && <ChatThemeDialog onClose={() => setOpen(false)} />}
    </>
  );
}
