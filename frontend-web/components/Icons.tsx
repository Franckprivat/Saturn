'use client';

import { useState, type CSSProperties, type ComponentType } from 'react';
import {
  Bell, Camera, CirclePlus, Eye, EyeOff, Check, Copy, FileText, Ghost, House, Image as ImageLucide, MessageCircle, Mic, MicOff,
  Ellipsis, Forward, Star, Paperclip, Pencil, Phone, PhoneOff, Pin, Plus, Reply, Search, SendHorizontal, Smile,
  SquarePen, Trash2, Users, Video, VideoOff, Volume2, X,
  ChartColumn, Clock, BellOff, Archive, ArchiveRestore, Timer, PinOff, EllipsisVertical,
  type LucideProps,
} from 'lucide-react';

/**
 * Jeu d'icônes de Saturn, basé sur Lucide : un seul style partout (trait
 * arrondi, coins doux), au lieu du mélange d'icônes pleines « Material »
 * et d'icônes au trait qu'on avait avant.
 */
interface IconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
  strokeWidth?: number;
}

const make = (Icon: ComponentType<LucideProps>, defaultSize = 20, defaultStroke = 2) => {
  const Wrapped = ({ size = defaultSize, className, style, strokeWidth = defaultStroke }: IconProps) => (
    <Icon size={size} className={className} style={style} strokeWidth={strokeWidth} absoluteStrokeWidth={false} aria-hidden />
  );
  Wrapped.displayName = `${Icon.displayName ?? 'Icon'}Icon`;
  return Wrapped;
};

// ── Navigation ──
export const HomeIcon = make(House, 22);
// Communautés : un groupe dans un cadre arrondi, pour se distinguer de l'icône
// Amis (deux personnes seules). Dessinée au même trait que les icônes Lucide.
export function CommunityIcon({ size = 22, className, style, strokeWidth = 2 }: IconProps) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      className={className} style={style} aria-hidden
    >
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="9.5" r="2.5" />
      <path d="M7.5 17.5a4.5 4.5 0 0 1 9 0" />
      <circle cx="6.5" cy="11" r="1.5" />
      <circle cx="17.5" cy="11" r="1.5" />
    </svg>
  );
}
export const ChatIcon = make(MessageCircle, 22);
export const BellIcon = make(Bell, 22);

// ── Appels ──
export const PhoneIcon = make(Phone);
export const PhoneOffIcon = make(PhoneOff);
export const VideoIcon = make(Video);
export const VideoOffIcon = make(VideoOff);

// ── Micro ──
export const MicIcon = make(Mic);
export const MicOffIcon = make(MicOff);
export const SpeakerIcon = make(Volume2);

// ── Saisie ──
export const SmileyIcon = make(Smile);
export const PaperclipIcon = make(Paperclip);
export const SendIcon = make(SendHorizontal, 18);
export const CameraIcon = make(Camera);
export const AttachIcon = make(CirclePlus);
export const ImageIcon = make(ImageLucide);
export const FileIcon = make(FileText);

// ── Actions message ──
export const ReplyIcon = make(Reply, 18);
export const EditIcon = make(Pencil, 18);
export const TrashIcon = make(Trash2, 18);
export const CopyIcon = make(Copy, 18);
export const PinIcon = make(Pin, 18);
export const ForwardIcon = make(Forward, 18);
export const StarIcon = make(Star, 18);
export const PollIcon = make(ChartColumn, 18);
export const ClockIcon = make(Clock, 18);
export const BellOffIcon = make(BellOff, 18);
export const ArchiveIcon = make(Archive, 18);
export const UnarchiveIcon = make(ArchiveRestore, 18);
export const TimerIcon = make(Timer, 18);
export const PinOffIcon = make(PinOff, 18);
export const MoreVerticalIcon = make(EllipsisVertical, 18);
export const MoreIcon = make(Ellipsis, 18);

// ── Divers ──
export const SearchIcon = make(Search, 18);
export const UsersIcon = make(Users, 18);
export const PlusIcon = make(Plus, 18);
export const NewChatIcon = make(SquarePen, 18);
export const CloseIcon = make(X, 18);
export const EyeIcon = make(Eye, 18);
export const EyeOffIcon = make(EyeOff, 18);
export const GhostIcon = make(Ghost, 18);
export const CheckIcon = make(Check, 14, 2.5);

// ── Accusé de lecture : une seule coche ──
export type ReceiptStatus = 'sent' | 'delivered' | 'read';

const RECEIPT_LABEL: Record<ReceiptStatus, string> = {
  sent: 'Envoyé',
  delivered: 'Distribué',
  read: 'Lu',
};

/**
 * Une seule coche qui change d'aspect selon l'état du message :
 *  - envoyé    : coche fine, grisée ;
 *  - distribué : coche dans un cercle, grisée ;
 *  - lu        : pastille pleine à la couleur d'accent, la coche se dessine
 *                (animation `sat-receipt-*` dans globals.css).
 * L'animation ne joue que quand l'état change sous les yeux de l'utilisateur,
 * pas à l'ouverture d'une conversation déjà lue.
 */
export function ReadReceipt({ status, size = 14 }: { status: ReceiptStatus; size?: number }) {
  const read = status === 'read';
  // Mémorise l'état précédent pendant le rendu (motif recommandé par React)
  const [prev, setPrev] = useState(status);
  const [animate, setAnimate] = useState(false);
  if (status !== prev) {
    setPrev(status);
    setAnimate(true);
  }
  return (
    <span
      key={animate ? status : 'static'}
      role="img"
      aria-label={RECEIPT_LABEL[status]}
      title={RECEIPT_LABEL[status]}
      className={`sat-receipt ${animate ? `sat-receipt-${status}` : ''} inline-flex`}
      style={{ color: read ? 'var(--sat-accent)' : 'var(--sat-faint)' }}
    >
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden>
        {status !== 'sent' && (
          <circle cx="8" cy="8" r="7" className="sat-receipt-ring"
            fill={read ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={read ? 0 : 1.4} />
        )}
        <path
          className="sat-receipt-check"
          d={status === 'sent' ? 'M3 8.5 6.5 12 13 4.5' : 'M4.8 8.3 7 10.5 11.2 5.8'}
          stroke={read ? '#fff' : 'currentColor'}
          strokeWidth={status === 'sent' ? 1.8 : 1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
        />
      </svg>
    </span>
  );
}
