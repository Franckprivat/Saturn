import type { StyleProp, ViewStyle } from 'react-native';
import {
  ArrowDown, ArrowUp, Bell, Camera, Check, ChevronLeft, ChevronRight, Circle, CircleAlert,
  CircleCheck, CircleHelp, CirclePlay, Link, CircleUserRound, CircleX, CloudOff, Copy, Ellipsis, ExternalLink,
  FileText, Globe, Heart, Image, Images, Laptop, LogIn, LogOut, Mail, MailOpen, MessageCircle,
  MessageSquareText, Mic, Orbit, Palette, Pause, Pencil, Phone, Pin, Play, Plus, Reply, Search,
  SendHorizontal, Share, ShieldCheck, Smartphone, SquarePen, Tag, Trash2, User, UserPlus, Users,
  Video, Volume1, X,
  type LucideIcon,
} from 'lucide-react-native';

/**
 * Icônes de l'appli, basées sur Lucide comme sur le site : un seul style au
 * trait arrondi. Les noms reprennent ceux d'Ionicons qu'on utilisait avant,
 * pour que chaque écran garde le même sens d'icône.
 */
const ICONS = {
  'add': Plus,
  'alert-circle-outline': CircleAlert,
  'arrow-down-outline': ArrowDown,
  'arrow-undo-outline': Reply,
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
  'chevron-forward': ChevronRight,
  'close': X,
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
  'globe-outline': Globe,
  'heart-outline': Heart,
  'help-circle-outline': CircleHelp,
  'image-outline': Image,
  'images': Images,
  'laptop-outline': Laptop,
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
  'phone-portrait-outline': Smartphone,
  'pin-outline': Pin,
  'planet': Orbit,
  'planet-outline': Orbit,
  'play': Play,
  'pricetag-outline': Tag,
  'search': Search,
  'search-outline': Search,
  'send': SendHorizontal,
  'share-outline': Share,
  'shield-checkmark-outline': ShieldCheck,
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
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

/** Icônes pleines : lecture / pause, plus lisibles remplies dans un petit bouton. */
const FILLED: ReadonlySet<IconName> = new Set<IconName>(['play', 'pause']);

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
