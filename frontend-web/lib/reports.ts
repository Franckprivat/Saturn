/** Motifs de signalement, communs au site et à l'appli. */
export const REPORT_REASONS = [
  { value: 'SPAM', label: 'Spam ou publicité', hint: 'Messages répétés, liens douteux' },
  { value: 'HARASSMENT', label: 'Harcèlement', hint: 'Insultes, intimidation, insistance' },
  { value: 'HATE', label: 'Propos haineux', hint: 'Attaques visant un groupe de personnes' },
  { value: 'VIOLENCE', label: 'Violence ou menaces', hint: 'Menaces, incitation à la violence' },
  { value: 'SEXUAL', label: 'Contenu sexuel', hint: 'Images ou propos sexuels non désirés' },
  { value: 'SCAM', label: 'Arnaque', hint: 'Demande d’argent, faux concours, hameçonnage' },
  { value: 'IMPERSONATION', label: 'Usurpation d’identité', hint: 'Se fait passer pour quelqu’un' },
  { value: 'OTHER', label: 'Autre chose', hint: 'Précise en quelques mots' },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]['value'];
export type ReportTarget = 'USER' | 'GROUP' | 'COMMUNITY' | 'MESSAGE';

export const REASON_LABEL: Record<string, string> = Object.fromEntries(
  REPORT_REASONS.map((r) => [r.value, r.label]),
);

export const TARGET_LABEL: Record<ReportTarget, string> = {
  USER: 'Profil',
  GROUP: 'Groupe',
  COMMUNITY: 'Communauté',
  MESSAGE: 'Message',
};

export interface ReportRow {
  id: string;
  targetType: ReportTarget;
  reason: string;
  details?: string | null;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  resolvedAt?: string | null;
  resolution?: string | null;
  messageId?: string | null;
  conversationId?: string | null;
  communityId?: string | null;
  snapshot?: {
    content?: string; fileUrl?: string | null; fileName?: string | null; fileType?: string | null;
    sender?: string | null; channel?: string | null; sentAt?: string;
    nickname?: string | null; name?: string | null; description?: string | null; members?: number;
  } | null;
  reporter?: { id: string; nickname?: string | null; image?: string | null; avatarColor?: string | null } | null;
  targetUser?: { id: string; nickname?: string | null; image?: string | null; avatarColor?: string | null } | null;
  resolvedBy?: { id: string; nickname?: string | null } | null;
  community?: { id: string; name: string; image?: string | null } | null;
  sameTargetCount?: number;
}

/** Format court d'un code d'invitation : 4K9PQX2M → 4K9P-QX2M. */
export function formatInviteCode(code?: string | null): string {
  if (!code) return '';
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}
