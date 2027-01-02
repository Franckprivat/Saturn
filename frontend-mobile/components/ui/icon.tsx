import type { StyleProp, ViewStyle } from 'react-native';
import {
  ArrowDown, ArrowRight, ArrowUp, Bell, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Circle, CircleAlert,
  CircleCheck, CircleHelp, CirclePlay, CircleUserRound, CircleX, Clock, CloudOff, Copy, Ellipsis, ExternalLink, Eye, EyeOff,
  FileText, Forward, Globe, Heart, Image, Images, Laptop, Link, LogIn, LogOut, Mail, MailOpen, MessageCircle,
  MessageSquareText, MessagesSquare, Mic, Orbit, Palette, Pause, Pencil, Phone, Pin, Play, Plus, Reply, Search,
  SendHorizontal, Share, Shield, ShieldCheck, Smartphone, Smile, SquarePen, Star, Tag, Tent, Trash2, User, UserMinus, UserPlus, UserRoundPlus, Users,
  Video, Volume1, X,
  ChartColumn, Minus, BellOff, Archive, ArchiveRestore, Timer, PinOff,
  Flag, Megaphone, Ban, Crown, BookOpen, KeyRound, RefreshCw, CalendarDays,
  Lock, LockOpen, HeartOff, ListPlus, Download, Eraser, Share2,
  type LucideIcon,
} from 'lucide-react-native';

/**
 * Icônes de l'appli, basées sur Lucide comme sur le site : un seul style au
 * trait arrondi. Les noms reprennent ceux d'Ionicons qu'on utilisait avant,
 * pour que chaque écran garde le même sens d'icône.
 */
const ICONS = {
  'add': Plus,
  'flag-outline': Flag,
  'megaphone-outline': Megaphone,
  'ban-outline': Ban,
  'crown-outline': Crown,
  'book-outline': BookOpen,
  'key-outline': KeyRound,
  'refresh-outline': RefreshCw,
  'calendar-outline': CalendarDays,
  'alert-circle-outline': CircleAlert,
  'arrow-down-outline': ArrowDown,
  'arrow-forward': ArrowRight,
  'arrow-undo-outline': Reply,
  'arrow-redo-outline': Forward,
  'arrow-up-outline': ArrowUp,
  'call': Phone,
  'call-outline': Phone,
  'camera': Camera,
  'camera-outline': Camera,
  'chatbox-ellipses-outline': MessageSquareText,
  'chatbubble-outline': MessageCircle,
  'chatbubbles': MessageCircle,
  'chatbubbles-outline': MessageCircle,
  'checkmark': Check,
  'checkmark-circle': CircleCheck,
  'chevron-back': ChevronLeft,
  'chevron-down': ChevronDown,
  'chevron-forward': ChevronRight,
  'chevron-up': ChevronUp,
  'close': X,
  'close-circle': CircleX,
  'close-circle-outline': CircleX,
  'cloud-offline-outline': CloudOff,
  'color-palette-outline': Palette,
  'copy-outline': Copy,
  'create-outline': SquarePen,
  'document-attach': FileText,
  'document-text': FileText,
  'ellipse-outline': Circle,
  'ellipsis-horizontal': Ellipsis,
  'enter-outline': LogIn,
  'exit-outline': LogOut,
  'eye-outline': Eye,
  'eye-off-outline': EyeOff,
  'globe-outline': Globe,
  'happy-outline': Smile,
  'heart-outline': Heart,
  'help-circle-outline': CircleHelp,
  'image-outline': Image,
  'images': Images,
  'laptop-outline': Laptop,
  'link-outline': Link,
  'log-out-outline': LogOut,
  'mail-open-outline': MailOpen,
  'mail-unread-outline': Mail,
  'mic': Mic,
  'notifications-outline': Bell,
  'open-outline': ExternalLink,
  'pause': Pause,
  'pencil': Pencil,
  'people': Users,
  'people-outline': Users,
  'person-add-outline': UserPlus,
  'person-circle-outline': CircleUserRound,
  'person-outline': User,
  'person-remove-outline': UserMinus,
  'phone-portrait-outline': Smartphone,
  'pin-outline': Pin,
  'planet': Orbit,
  'planet-outline': Orbit,
  // Communautés : une tente, comme sur le site
  'tent': Tent,
  'tent-outline': Tent,
  'play': Play,
  'pricetag-outline': Tag,
  'search': Search,
  'search-outline': Search,
  'send': SendHorizontal,
  'share-outline': Share,
  'shield-checkmark-outline': ShieldCheck,
  'shield-half-outline': Shield,
  'star': Star,
  'star-outline': Star,
  'time-outline': Clock,
  'trash-outline': Trash2,
  'videocam-outline': Video,
  'volume-medium-outline': Volume1,
  // Fiches contact et groupe
  'document-outline': FileText,
  'document-text-outline': FileText,
  'images-outline': Images,
  'link': Link,
  'mic-outline': Mic,
  'person-add': UserPlus,
  'play-circle': CirclePlay,
  // Connexion et inscription
  'chatbubbles-square-outline': MessagesSquare,
  'person-round-add-outline': UserRoundPlus,
  // Sondages, réglages d'une discussion, messages éphémères
  'stats-chart': ChartColumn,
  'remove': Minus,
  'notifications-off-outline': BellOff,
  'archive-outline': Archive,
  'unarchive-outline': ArchiveRestore,
  'timer-outline': Timer,
  'pin-off-outline': PinOff,
  // Fiche contact : verrouillage, favoris, listes, export, effacement, partage
  'lock-closed-outline': Lock,
  'lock-open-outline': LockOpen,
  'heart-dislike-outline': HeartOff,
  'list-outline': ListPlus,
  'download-outline': Download,
  'eraser-outline': Eraser,
  'share-social-outline': Share2,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

/** Icônes pleines : lecture / pause et étoile d'un message important, plus lisibles remplies dans un petit bouton. */
const FILLED: ReadonlySet<IconName> = new Set<IconName>(['play', 'pause', 'star']);

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
}

export function Icon({ name, size = 24, color = '#000', strokeWidth = 2, style }: Props) {
  const Glyph = ICONS[name];
  return (
    <Glyph
      size={size}
      color={color}
      strokeWidth={strokeWidth}
      fill={FILLED.has(name) ? color : 'none'}
      style={style}
    />
  );
}
