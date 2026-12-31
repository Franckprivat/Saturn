'use client';

import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import jsQR from 'jsqr';
import { Camera, ImageUp, Link2, ScanLine, X } from 'lucide-react';
import { extractShareToken } from '@/lib/profileShare';

/** Lit un QR code dans une image (photo importée ou image de la caméra). */
function decode(source: CanvasImageSource, w: number, h: number, canvas: HTMLCanvasElement) {
  // Une image réduite suffit et se lit bien plus vite
  const scale = Math.min(1, 720 / Math.max(w, h));
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' })?.data ?? null;
}

/**
 * Scanner le QR code d'un ami avec la caméra de l'ordinateur ou du téléphone.
 * Sans caméra : importer une photo du code, ou coller son lien.
 */
export function QrScanner({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState<'starting' | 'on' | 'off'>('starting');
  const [error, setError] = useState('');
  const [pasted, setPasted] = useState('');

  const open = (text: string) => {
    const token = extractShareToken(text);
    if (!token) {
      setError('Ce QR code n’est pas un profil Saturn.');
      return false;
    }
    onClose();
    router.push(`/u/${token}`);
    return true;
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const scan = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (stopped || !video || !canvas) return;
      if (video.readyState >= 2 && video.videoWidth) {
        const text = decode(video, video.videoWidth, video.videoHeight, canvas);
        if (text && open(text)) return;
      }
      timer = setTimeout(scan, 180);
    };

    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera('off');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => {
        if (stopped) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = s;
        void video.play().catch(() => {});
        setCamera('on');
        scan();
      })
      .catch(() => setCamera('off'));

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canvasRef.current) return;
    setError('');
    try {
      const bitmap = await createImageBitmap(file);
      const text = decode(bitmap, bitmap.width, bitmap.height, canvasRef.current);
      if (!text) setError('Aucun QR code trouvé sur cette image.');
      else open(text);
    } catch {
      setError('Image illisible.');
    }
  };

  // Portail : un parent animé (transform) piègerait `fixed` dans le panneau
  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Scanner un QR code"
    >
      <div
        className="w-full sm:max-w-md bg-[var(--sat-surface)] text-[var(--sat-text)] rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold flex items-center gap-2"><ScanLine size={20} /> Scanner un QR code</h3>
          <button onClick={onClose} aria-label="Fermer" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[var(--sat-hover)] transition">
            <X size={20} />
          </button>
        </div>

        <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-black">
          <video ref={videoRef} playsInline muted className={camera === 'on' ? 'w-full h-full object-cover' : 'hidden'} />
          {camera === 'on' && (
            <div className="absolute inset-[14%] rounded-3xl border-[3px] border-white/90 shadow-[0_0_0_999px_rgba(0,0,0,0.35)] pointer-events-none" />
          )}
          {camera !== 'on' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/80 text-sm px-8 text-center">
              <Camera size={32} />
              {camera === 'starting' ? 'Ouverture de la caméra…' : 'Caméra indisponible. Importe une photo du code ou colle le lien.'}
            </div>
          )}
        </div>
        <canvas ref={canvasRef} className="hidden" />

        {error && <p className="text-sm text-[#EF4444] text-center">{error}</p>}

        <button
          onClick={() => fileRef.current?.click()}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-sm font-semibold transition"
        >
          <ImageUp size={18} /> Importer une photo du code
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />

        <form
          className="flex gap-2"
          onSubmit={(e) => { e.preventDefault(); setError(''); open(pasted); }}
        >
          <div className="flex-1 flex items-center gap-2 px-3 rounded-2xl bg-[var(--sat-hover)] border border-[var(--sat-border-2)] focus-within:border-[var(--sat-accent)]">
            <Link2 size={16} className="text-[var(--sat-muted)] flex-shrink-0" />
            <input
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder="Coller un lien de profil"
              className="w-full bg-transparent py-2.5 text-sm focus:outline-none placeholder-[var(--sat-faint)]"
            />
          </div>
          <button type="submit" disabled={!pasted.trim()} className="px-4 rounded-2xl bg-[var(--sat-accent)] text-white text-sm font-semibold disabled:opacity-50">
            Ouvrir
          </button>
        </form>
      </div>
    </div>,
    document.body,
  );
}
