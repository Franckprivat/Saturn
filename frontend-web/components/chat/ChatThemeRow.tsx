'use client';

import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useChatStore } from '@/store/chatStore';
import { useChatThemeStore } from '@/store/chatThemeStore';
import { colorLabel, effectiveTheme, themeLabel } from '@/lib/chatThemes';
import { ChatThemeDialog, ThemePreview } from './ChatThemeDialog';

/**
 * Ligne « Thème de la discussion » des infos du contact ou du groupe
 * (comme dans WhatsApp) : vignette du thème actuel, ouvre le choix du thème.
 */
export function ChatThemeRow({ conversationId, title }: { conversationId: string; title?: string }) {
  const settings = useChatStore((s) => s.conversations.find((c) => c.id === conversationId)?.mySettings);
  const defaults = useChatThemeStore();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!defaults.loaded) defaults.load().catch(() => {}); }, [defaults]);
  const theme = effectiveTheme(settings, defaults);
  const name = theme.custom ? themeLabel(theme.wallpaper, theme.bubble) : 'Par défaut';

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="w-full flex items-center gap-3 p-2.5 rounded-2xl text-left transition hover:bg-[var(--sat-hover)]"
        style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}>
        <ThemePreview wallpaper={theme.wallpaper} bubble={theme.bubble} compact
          className="w-11 h-14 rounded-lg flex-shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold" style={{ color: 'var(--sat-text)' }}>Thème de la discussion</span>
          <span className="block text-xs truncate" style={{ color: 'var(--sat-muted)' }}>
            {name} · messages {colorLabel(theme.bubble)}
          </span>
        </span>
        <ChevronRight size={17} style={{ color: 'var(--sat-faint)' }} />
      </button>
      {open && <ChatThemeDialog conversationId={conversationId} title={title} onClose={() => setOpen(false)} />}
    </>
  );
}
