'use client';

import { useState } from 'react';
import { mediaUrl } from '@/lib/media';
import { ImageLightbox } from '@/components/media/ImageLightbox';
import { FileIcon, ImageIcon, SearchIcon, StarIcon } from '@/components/Icons';

/** Message avec pièce jointe, tel que renvoyé par GET /conversations/:id. */
export interface SharedAttachment {
  id: string;
  fileUrl: string | null;
  fileName?: string | null;
  fileType?: string | null;
  createdAt: string;
  deletedAt?: string | null;
  sender?: { nickname?: string | null; email?: string | null } | null;
}

const isMedia = (a: SharedAttachment) => !!a.fileType && (a.fileType.startsWith('image/') || a.fileType.startsWith('video/'));

/** Sépare les pièces jointes en médias (photos, vidéos) et fichiers (le reste), les plus récentes d'abord. */
export function splitAttachments(list: SharedAttachment[]) {
  const all = list.filter((a) => a.fileUrl && !a.deletedAt).slice().reverse();
  return { media: all.filter(isMedia), files: all.filter((a) => !isMedia(a)) };
}

function Empty({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center py-14 gap-3 text-center px-6">
      <span className="opacity-30" style={{ color: 'var(--sat-muted)' }}>{icon}</span>
      <p className="text-xs" style={{ color: 'var(--sat-muted)' }}>{text}</p>
    </div>
  );
}

/** Grille des photos et vidéos partagées. */
export function SharedMediaGrid({ items, loading }: { items: SharedAttachment[]; loading?: boolean }) {
  const [viewer, setViewer] = useState<string | null>(null);
  if (loading) return <p className="text-xs text-center py-10" style={{ color: 'var(--sat-muted)' }}>Chargement…</p>;
  if (items.length === 0) return <Empty icon={<ImageIcon size={34} />} text="Aucune photo ni vidéo partagée pour l'instant" />;
  return (
    <>
      <div className="grid grid-cols-3 gap-1 p-3">
        {items.map((a) => {
          const url = mediaUrl(a.fileUrl!) ?? '';
          const video = a.fileType?.startsWith('video/');
          return video ? (
            <a key={a.id} href={url} target="_blank" rel="noreferrer" title={a.fileName || 'Vidéo'}
              className="relative aspect-square rounded-lg overflow-hidden block" style={{ background: 'var(--sat-hover)' }}>
              <video src={url} className="w-full h-full object-cover" muted preload="metadata" />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="w-8 h-8 rounded-full flex items-center justify-center bg-black/50">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                </span>
              </span>
            </a>
          ) : (
            <button key={a.id} type="button" onClick={() => setViewer(url)} title={a.fileName || 'Photo'}
              className="aspect-square rounded-lg overflow-hidden transition hover:opacity-85" style={{ background: 'var(--sat-hover)' }}>
              <img src={url} alt={a.fileName || ''} className="w-full h-full object-cover" loading="lazy" />
            </button>
          );
        })}
      </div>
      {viewer && <ImageLightbox src={viewer} onClose={() => setViewer(null)} />}
    </>
  );
}

/** Liste des documents, vocaux et autres fichiers partagés. */
export function SharedFilesList({ items, loading }: { items: SharedAttachment[]; loading?: boolean }) {
  if (loading) return <p className="text-xs text-center py-10" style={{ color: 'var(--sat-muted)' }}>Chargement…</p>;
  if (items.length === 0) return <Empty icon={<FileIcon size={34} />} text="Aucun fichier partagé pour l'instant" />;
  return (
    <div className="p-3 space-y-1.5">
      {items.map((a) => (
        <a key={a.id} href={mediaUrl(a.fileUrl!)} download={a.fileName || undefined} target="_blank" rel="noreferrer"
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition hover:bg-[var(--sat-hover)]"
          style={{ background: 'var(--sat-panel)', border: '1px solid var(--sat-border)' }}>
          <span className="flex-shrink-0" style={{ color: 'var(--sat-accent)' }}><FileIcon size={18} /></span>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold truncate" style={{ color: 'var(--sat-text)' }}>
              {a.fileName || (a.fileType?.startsWith('audio/') ? 'Message vocal' : 'Fichier')}
            </p>
            <p className="text-[10px]" style={{ color: 'var(--sat-faint)' }}>
              {a.sender?.nickname || a.sender?.email || ''} · {new Date(a.createdAt).toLocaleDateString('fr-FR')}
            </p>
          </div>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--sat-faint)', flexShrink: 0 }} aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </a>
      ))}
    </div>
  );
}

/** Onglet des panneaux « Infos du contact » et « Paramètres du groupe ». */
export function PanelTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="tab" aria-selected={active} onClick={onClick}
      className="flex-1 py-2.5 text-[11px] font-semibold transition-all duration-150 relative"
      style={{ color: active ? 'var(--sat-accent)' : 'var(--sat-muted)' }}>
      {children}
      {active && <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full" style={{ background: 'var(--sat-accent)' }} />}
    </button>
  );
}

/** Raccourcis rangés dans le panneau : recherche dans la discussion et messages importants. */
export function ConversationShortcuts({ onSearch, onShowStarred }: { onSearch?: () => void; onShowStarred?: () => void }) {
  if (!onSearch && !onShowStarred) return null;
  const btn = 'flex-1 flex flex-col items-center gap-1.5 py-3 rounded-xl text-[11px] font-semibold transition hover:bg-[var(--sat-hover)]';
  return (
    <div className="flex gap-2">
      {onSearch && (
        <button type="button" onClick={onSearch} className={btn}
          style={{ border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }}>
          <span style={{ color: 'var(--sat-accent)' }}><SearchIcon size={18} /></span>
          Rechercher
        </button>
      )}
      {onShowStarred && (
        <button type="button" onClick={onShowStarred} className={btn}
          style={{ border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }}>
          <span style={{ color: 'var(--sat-accent)' }}><StarIcon size={18} /></span>
          Messages importants
        </button>
      )}
    </div>
  );
}
