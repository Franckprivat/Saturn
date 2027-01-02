'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, ImageIcon, RefreshCw, Trash2 } from 'lucide-react';
import { mediaUrl } from '@/lib/media';
import { Modal, PrimaryButton, SecondaryButton } from '@/components/chat/ChatDialogs';

/**
 * Menu « Modifier la photo de profil » : prendre une photo avec la caméra,
 * en choisir une, ou supprimer la photo actuelle. `onPick` reçoit le fichier
 * choisi ou pris ; `onRemove` retire la photo.
 */
export function ProfilePhotoMenu({ image, initial, gradient, onPick, onRemove, onClose }: {
  image: string | null;
  initial: string;
  gradient: string;
  onPick: (file: File) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState(false);

  if (camera) {
    return <CameraCapture onClose={() => setCamera(false)} onCapture={(f) => { onPick(f); onClose(); }} />;
  }

  const item = 'w-full flex items-center gap-3.5 px-4 py-3.5 text-left text-[15px] font-medium transition hover:bg-[var(--sat-hover)]';
  return (
    <Modal title="Modifier la photo de profil" onClose={onClose}
      icon={
        <span className={`w-10 h-10 rounded-full overflow-hidden flex items-center justify-center text-white font-bold ${image ? '' : `bg-gradient-to-br ${gradient}`}`}>
          {image ? <img src={mediaUrl(image)} alt="" className="w-full h-full object-cover" /> : initial}
        </span>
      }>
      <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--sat-hover)' }}>
        <button className={item} onClick={() => setCamera(true)}>
          <Camera size={20} style={{ color: 'var(--sat-muted)' }} /> Prendre une photo
        </button>
        <button className={item} onClick={() => fileRef.current?.click()} style={{ borderTop: '1px solid var(--sat-border)' }}>
          <ImageIcon size={20} style={{ color: 'var(--sat-muted)' }} /> Choisir une photo
        </button>
        {image && (
          <button className={item} onClick={() => { onRemove(); onClose(); }}
            style={{ borderTop: '1px solid var(--sat-border)', color: 'var(--sat-danger, #B3261E)' }}>
            <Trash2 size={20} /> Supprimer la photo
          </button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) { onPick(f); onClose(); }
        }} />
    </Modal>
  );
}

/** Prise de vue avec la caméra de l'ordinateur ou du téléphone (aperçu en miroir, cadrage carré). */
function CameraCapture({ onCapture, onClose }: { onCapture: (file: File) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  const problem = supported ? error : 'La caméra n’est pas disponible dans ce navigateur.';

  useEffect(() => {
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) return;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1080 }, height: { ideal: 1080 } }, audio: false })
      .then((stream) => {
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().then(() => setReady(true)).catch(() => setReady(true));
        }
      })
      .catch(() => setError('Accès à la caméra refusé. Autorise-le dans ton navigateur, ou choisis une photo.'));
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [facing]);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const side = Math.min(video.videoWidth, video.videoHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(side, 1080);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Même sens que l'aperçu (miroir) pour la caméra frontale
    if (facing === 'user') { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) onCapture(new File([blob], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.9);
  };

  return (
    <Modal title="Prendre une photo" onClose={onClose}
      footer={<>
        <PrimaryButton onClick={capture} disabled={!ready || !!problem}>Prendre la photo</PrimaryButton>
        <SecondaryButton onClick={onClose}>Annuler</SecondaryButton>
      </>}>
      {problem ? (
        <p className="text-sm text-center py-8" style={{ color: 'var(--sat-muted)' }}>{problem}</p>
      ) : (
        <div className="relative aspect-square w-full rounded-full overflow-hidden bg-black mx-auto max-w-[280px]">
          <video ref={videoRef} playsInline muted className="w-full h-full object-cover"
            style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }} />
          <button onClick={() => { setReady(false); setFacing((f) => (f === 'user' ? 'environment' : 'user')); }}
            aria-label="Changer de caméra" title="Changer de caméra"
            className="absolute bottom-4 left-1/2 -translate-x-1/2 w-10 h-10 rounded-full flex items-center justify-center bg-black/50 text-white backdrop-blur">
            <RefreshCw size={18} />
          </button>
        </div>
      )}
    </Modal>
  );
}
