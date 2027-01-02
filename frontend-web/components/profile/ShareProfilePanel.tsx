'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import {
  Check, Copy, Download, Mail, MessageCircle, MessageSquareText, RefreshCw, RotateCcw, ScanLine, Send, Share2,
  type LucideIcon,
} from 'lucide-react';
import { api } from '@/lib/api';
import { toast } from '@/components/ui/Toast';
import { apiErrorMessage } from '@/lib/errors';
import { useThemeStore, ACCENTS, THEMES } from '@/store/themeStore';
import { profileUrl, QR_INK, type ShareLink, type ShareQr } from '@/lib/profileShare';
import { renderProfileCard } from '@/lib/profileCardImage';
import { QrScanner } from './QrScanner';
import { SendProfileModal } from './SendProfileModal';

interface Props {
  user: {
    id: string;
    name: string;
    bio?: string | null;
    image?: string | null;
    avatarColor?: string | null;
  };
}

function formatLeft(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Rubrique « Partager mon profil » : un QR code recréé à chaque ouverture et
 * qui se renouvelle tout seul, le lien permanent et les autres façons de
 * partager (copier, partager, image, discussion Saturn, scanner).
 */
export function ShareProfilePanel({ user }: Props) {
  const accentKey = useThemeStore((s) => s.accent);
  // Thème sombre : fond du QR légèrement cassé pour ne pas éblouir (toujours lisible)
  const dark = useThemeStore((s) => THEMES[s.theme]?.isDark ?? false);
  const qrBg = dark ? '#ECE9E2' : '#FFFFFF';
  const palette = ACCENTS[accentKey] ?? ACCENTS.amber;
  // QR code en gris anthracite : plus doux que la couleur d'accent, et toujours bien lisible
  const fg = QR_INK;

  const [link, setLink] = useState<ShareLink | null>(null);
  const [qr, setQr] = useState<ShareQr | null>(null);
  const [left, setLeft] = useState(0);
  const [loadingQr, setLoadingQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState<'reset' | 'image' | null>(null);
  const [scanner, setScanner] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const cardQrRef = useRef<HTMLCanvasElement>(null);

  const newQr = useCallback(async () => {
    setLoadingQr(true);
    try {
      const { data } = await api.post<ShareQr>('/profile-share/qr');
      setQr(data);
    } catch (err) {
      toast(apiErrorMessage(err, 'Impossible de créer le QR code'), 'error');
    } finally {
      setLoadingQr(false);
    }
  }, []);

  // À chaque ouverture : lien permanent + QR code tout neuf
  useEffect(() => {
    setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
    api.get<ShareLink>('/profile-share/me').then((r) => setLink(r.data)).catch(() => {});
    void newQr();
  }, [newQr]);

  // Compte à rebours, puis nouveau code automatiquement (seulement si l'onglet est visible)
  useEffect(() => {
    if (!qr) return;
    const tick = () => {
      const s = Math.max(0, Math.round((new Date(qr.expiresAt).getTime() - Date.now()) / 1000));
      setLeft(s);
      if (s <= 5 && document.visibilityState === 'visible' && !loadingQr) void newQr();
    };
    tick();
    const id = setInterval(tick, 1000);
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, [qr, newQr, loadingQr]);

  const url = link ? profileUrl(link.token) : '';
  const shareText = `Ajoute-moi sur Saturn : ${user.name}`;

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast('Copie impossible : sélectionne le lien à la main', 'error');
    }
  };

  const nativeShare = async () => {
    if (!url) return;
    try {
      await navigator.share({ title: 'Mon profil Saturn', text: shareText, url });
    } catch { /* partage annulé */ }
  };

  const reset = async () => {
    setBusy('reset');
    try {
      const { data } = await api.post<ShareLink>('/profile-share/me/reset');
      setLink(data);
      setConfirmReset(false);
      await newQr();
      toast('Nouveau lien créé. L’ancien ne marche plus.', 'success');
    } catch (err) {
      toast(apiErrorMessage(err, 'Réinitialisation impossible'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const saveImage = async () => {
    if (!url || !cardQrRef.current) return;
    setBusy('image');
    try {
      const blob = await renderProfileCard({
        name: user.name,
        bio: user.bio,
        image: user.image,
        avatarColor: user.avatarColor,
        link: url,
        accent: palette.primary,
        qr: cardQrRef.current,
      });
      const file = new File([blob], 'profil-saturn.png', { type: 'image/png' });
      // Sur téléphone : feuille de partage (story, galerie…) ; sinon téléchargement
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Mon profil Saturn' }); return; } catch { /* annulé → téléchargement */ }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'profil-saturn.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch {
      toast('Impossible de créer l’image', 'error');
    } finally {
      setBusy(null);
    }
  };

  const qrValue = qr ? profileUrl(qr.token) : '';
  const progress = qr ? Math.min(1, left / qr.ttlSeconds) : 0;

  return (
    <>
      {/* QR code éphémère */}
      <div className="bg-[var(--sat-surface)] border border-[var(--sat-border)] rounded-3xl p-5 sm:p-6 flex flex-col items-center gap-4 text-center">
        <p className="text-sm text-[var(--sat-muted)] max-w-xs">Fais scanner ce code pour qu&apos;on t&apos;ajoute en ami sur Saturn.</p>
        {/* Fond blanc volontaire : nécessaire pour la lisibilité du QR */}
        <div className={`relative p-4 rounded-3xl w-[min(100%,252px)] aspect-square ${dark ? 'ring-1 ring-white/10' : 'shadow-xl'}`} style={{ background: qrBg }}>
          {qrValue ? (
            <QRCodeSVG
              key={qr?.token}
              value={qrValue}
              size={220}
              level="H"
              fgColor={fg}
              bgColor={qrBg}
              marginSize={0}
              imageSettings={{ src: '/saturn-mark.png', height: 40, width: 44, excavate: true }}
              className="w-full h-full sat-panel-in"
              title="QR code de ton profil"
            />
          ) : (
            <div className="w-full h-full rounded-2xl bg-[var(--sat-hover)] animate-pulse" />
          )}
          {loadingQr && qrValue && <div className="absolute inset-0 rounded-3xl" style={{ background: qrBg, opacity: 0.6 }} />}
        </div>

        <div className="w-full max-w-[252px] space-y-1.5">
          <div className="h-1 rounded-full bg-[var(--sat-hover)] overflow-hidden">
            <div className="h-full rounded-full bg-[var(--sat-accent)] transition-[width] duration-1000 ease-linear" style={{ width: `${progress * 100}%` }} />
          </div>
          <div className="flex items-center justify-between text-xs text-[var(--sat-muted)]">
            <span>{qr ? `Nouveau code dans ${formatLeft(left)}` : 'Création du code…'}</span>
            <button onClick={newQr} disabled={loadingQr} className="flex items-center gap-1 font-semibold text-[var(--sat-accent)] hover:opacity-80 disabled:opacity-50">
              <RefreshCw size={13} className={loadingQr ? 'animate-spin' : ''} /> Changer
            </button>
          </div>
        </div>
        <p className="text-[11px] text-[var(--sat-faint)] max-w-xs">
          Ce code change à chaque ouverture et expire au bout de quelques minutes : une capture d&apos;écran ne sert plus après.
        </p>
      </div>

      {/* Lien permanent */}
      <div className="bg-[var(--sat-surface)] border border-[var(--sat-border)] rounded-3xl p-4 space-y-3">
        <p className="text-[10px] uppercase tracking-widest text-[var(--sat-muted)] font-semibold">Ton lien</p>
        <div className="flex items-center gap-2">
          <input
            readOnly
            value={url || 'Chargement…'}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Lien de ton profil"
            className="flex-1 min-w-0 bg-[var(--sat-hover)] border border-[var(--sat-border-2)] rounded-xl px-3 py-2.5 text-sm text-[var(--sat-text)] focus:outline-none focus:border-[var(--sat-accent)]"
          />
          <button
            onClick={copy}
            disabled={!url}
            className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition disabled:opacity-50 ${dark ? 'bg-[var(--sat-active)] hover:bg-[var(--sat-hover)] text-[var(--sat-text)] ring-1 ring-[var(--sat-border-2)]' : 'bg-[var(--sat-text)] hover:opacity-85 text-[var(--sat-surface)]'}`}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span className="hidden sm:inline">{copied ? 'Copié' : 'Copier'}</span>
          </button>
        </div>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-xs text-[var(--sat-faint)] flex-1 min-w-[180px]">Ce lien ne change pas. Réinitialise-le s&apos;il circule trop.</p>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button onClick={() => setConfirmReset(false)} className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] transition">Annuler</button>
              <button onClick={reset} disabled={busy === 'reset'} className="px-3 py-1.5 rounded-full text-xs font-semibold text-white bg-[#B3261E] hover:opacity-90 transition disabled:opacity-50">
                {busy === 'reset' ? '…' : 'Confirmer'}
              </button>
            </div>
          ) : (
            <button onClick={() => setConfirmReset(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-[#B3261E] bg-red-500/10 hover:bg-red-500/20 transition">
              <RotateCcw size={13} /> Réinitialiser le lien
            </button>
          )}
        </div>
      </div>

      {/* Autres façons de partager */}
      <div className="bg-[var(--sat-surface)] border border-[var(--sat-border)] rounded-3xl p-4 space-y-3">
        <p className="text-[10px] uppercase tracking-widest text-[var(--sat-muted)] font-semibold">Partager autrement</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {canShare && <ShareTile icon={Share2} label="Partager…" onClick={nativeShare} disabled={!url} />}
          <ShareTile icon={Send} label="Dans une discussion" onClick={() => setSendOpen(true)} />
          <ShareTile icon={Download} label={busy === 'image' ? 'Création…' : 'Enregistrer l’image'} onClick={saveImage} disabled={!url || busy === 'image'} />
          <ShareTile icon={MessageCircle} label="WhatsApp" href={url ? `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${url}`)}` : undefined} />
          <ShareTile icon={MessageSquareText} label="SMS" href={url ? `sms:?&body=${encodeURIComponent(`${shareText} ${url}`)}` : undefined} />
          <ShareTile icon={Mail} label="E-mail" href={url ? `mailto:?subject=${encodeURIComponent('Ajoute-moi sur Saturn')}&body=${encodeURIComponent(`${shareText}\n\n${url}`)}` : undefined} />
        </div>
        <p className="text-[11px] text-[var(--sat-faint)]">L&apos;image et les messages utilisent ton lien permanent, pour rester valables.</p>
      </div>

      {/* Scanner le code d'un ami */}
      <button
        onClick={() => setScanner(true)}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[var(--sat-surface)] border border-[var(--sat-border)] hover:border-[var(--sat-accent)] text-sm font-semibold transition"
      >
        <ScanLine size={18} className="text-[var(--sat-accent)]" /> Scanner le QR code d&apos;un ami
      </button>

      {/* QR du lien permanent, hors écran, pour l'image à enregistrer */}
      {url && (
        <div className="hidden" aria-hidden>
          <QRCodeCanvas ref={cardQrRef} value={url} size={600} level="H" fgColor={fg} bgColor="#FFFFFF" marginSize={0} />
        </div>
      )}

      {scanner && <QrScanner onClose={() => setScanner(false)} />}
      {sendOpen && <SendProfileModal meId={user.id} onClose={() => setSendOpen(false)} />}
    </>
  );
}

function ShareTile({ icon: Icon, label, onClick, href, disabled }: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
}) {
  const cls = 'flex flex-col items-center justify-center gap-1.5 px-2 py-3 rounded-2xl bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-xs font-semibold text-center transition min-h-[76px]';
  const body = (<><Icon size={20} className="text-[var(--sat-accent)]" /><span className="leading-tight">{label}</span></>);
  if (href !== undefined || (onClick === undefined)) {
    return href ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a>
    ) : (
      <span className={`${cls} opacity-50`}>{body}</span>
    );
  }
  return <button onClick={onClick} disabled={disabled} className={`${cls} disabled:opacity-50`}>{body}</button>;
}
