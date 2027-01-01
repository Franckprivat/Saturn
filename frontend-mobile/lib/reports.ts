/** Motifs de signalement, les mêmes que sur le site. */
export const REPORT_REASONS = [
  { value: 'SPAM', label: 'Spam ou publicité' },
  { value: 'HARASSMENT', label: 'Harcèlement' },
  { value: 'HATE', label: 'Propos haineux' },
  { value: 'VIOLENCE', label: 'Violence ou menaces' },
  { value: 'SEXUAL', label: 'Contenu sexuel' },
  { value: 'SCAM', label: 'Arnaque' },
  { value: 'IMPERSONATION', label: 'Usurpation d’identité' },
  { value: 'OTHER', label: 'Autre chose' },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]['value'];
export type ReportTarget = 'USER' | 'GROUP' | 'COMMUNITY' | 'MESSAGE';

export const REASON_LABEL: Record<string, string> = Object.fromEntries(REPORT_REASONS.map((r) => [r.value, r.label]));

export interface ReportRow {
  id: string;
  targetType: ReportTarget;
  reason: string;
  details?: string | null;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  messageId?: string | null;
  snapshot?: { content?: string; fileName?: string | null; channel?: string | null; name?: string | null } | null;
  reporter?: { id: string; nickname?: string | null } | null;
  targetUser?: { id: string; nickname?: string | null; image?: string | null; avatarColor?: string | null } | null;
  sameTargetCount?: number;
}

/** 4K9PQX2M → 4K9P-QX2M */
export function formatInviteCode(code?: string | null): string {
  if (!code) return '';
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}
