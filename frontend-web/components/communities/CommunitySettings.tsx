'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle, Ban, Camera, Check, ChevronRight, Copy, Flag, History, Inbox, KeyRound, Link2, Plus,
  RefreshCw, Search, Settings, Shield, Trash2, Users, X, BellOff, type LucideIcon,
} from 'lucide-react';
import { api } from '@/lib/api';
import { toast } from '@/components/ui/Toast';
import { Spinner } from '@/components/ui/Spinner';
import { Avatar } from '@/components/ui/Avatar';
import { apiErrorMessage } from '@/lib/errors';
import { REASON_LABEL, TARGET_LABEL, formatInviteCode, type ReportRow } from '@/lib/reports';
import {
  can, ROLE_LABELS, type CommunityDetail, type CommunityRole, type PermissionAction,
} from '@/store/communityStore';
import { CommunityAvatar, INPUT_CLASS, cn } from './CommunityUI';
import { RoleIcon, type SettingsSection } from './CommunityOverview';
import './community-motion.css';

type UserRef = { id: string; nickname?: string | null; email?: string | null; image?: string | null; avatarColor?: string | null };
interface LinkRow {
  id: string; token: string; code?: string | null; label?: string | null; state: string; uses: number; maxUses?: number | null;
  expiresAt?: string | null; createdAt: string; creator?: UserRef | null;
  joins: { id: string; joinedAt: string; user: UserRef }[];
}
interface InviteRow { id: string; status: string; createdAt: string; invitee: UserRef; inviter?: UserRef | null }
interface RequestRow { id: string; message?: string | null; user: UserRef & { createdAt: string; bio?: string | null }; mutualFriends: UserRef[]; mutualFriendsCount: number }
interface BanRow { id: string; createdAt: string; reason?: string | null; user: UserRef }
interface AuditRow { id: string; action: string; createdAt: string; actor?: UserRef | null; target?: UserRef | null; metadata?: Record<string, unknown> | null }
interface PermissionSettings { joinPolicy: 'OPEN' | 'APPROVAL'; permissions: Record<string, string> }

const NAV: { key: SettingsSection; label: string; icon: LucideIcon; group: string; visible: (d: CommunityDetail) => boolean }[] = [
  { key: 'general', label: 'Général et règles', icon: Settings, group: 'Communauté', visible: (d) => d.myRole === 'OWNER' || d.myRole === 'ADMIN' },
  { key: 'roles', label: 'Rôles et autorisations', icon: Shield, group: 'Communauté', visible: (d) => d.myRole === 'OWNER' || d.myRole === 'ADMIN' },
  { key: 'members', label: 'Membres', icon: Users, group: 'Personnes', visible: () => true },
  { key: 'invites', label: 'Invitations et codes', icon: KeyRound, group: 'Personnes', visible: (d) => can(d, 'createLink') },
  { key: 'requests', label: 'Demandes d’adhésion', icon: Inbox, group: 'Personnes', visible: (d) => can(d, 'approveRequests') },
  { key: 'reports', label: 'Signalements', icon: Flag, group: 'Modération', visible: (d) => can(d, 'reviewReports') },
  { key: 'bans', label: 'Bannis', icon: Ban, group: 'Modération', visible: (d) => can(d, 'ban') },
  { key: 'audit', label: 'Journal', icon: History, group: 'Modération', visible: (d) => can(d, 'manageLinks') },
  { key: 'danger', label: 'Zone sensible', icon: AlertTriangle, group: 'Autres', visible: () => true },
];

const PERMISSION_GROUPS: { title: string; items: { action: PermissionAction; label: string; hint: string }[] }[] = [
  { title: 'Invitations', items: [
    { action: 'invite', label: 'Inviter des amis', hint: 'Envoyer une invitation directe' },
    { action: 'createLink', label: 'Créer des liens et des codes', hint: 'Et voir qui les a utilisés' },
    { action: 'manageLinks', label: 'Gérer tous les liens', hint: 'Désactiver, régénérer, supprimer ; voir le journal' },
    { action: 'approveRequests', label: 'Accepter les demandes', hint: 'Quand l’adhésion est sur approbation' },
  ] },
  { title: 'Organisation', items: [
    { action: 'manageChannels', label: 'Gérer les salons', hint: 'Créer, renommer, supprimer, mode annonces' },
    { action: 'promote', label: 'Changer les rôles', hint: 'Toujours en dessous de son propre rôle' },
  ] },
  { title: 'Modération', items: [
    { action: 'reviewReports', label: 'Traiter les signalements', hint: 'Voir la file et la clore' },
    { action: 'mute', label: 'Rendre muet', hint: 'Empêcher d’écrire pendant un temps' },
    { action: 'kick', label: 'Exclure', hint: 'Retirer de la communauté' },
    { action: 'ban', label: 'Bannir', hint: 'Exclure sans retour possible' },
  ] },
];

const ROLE_STEPS: { value: CommunityRole; label: string }[] = [
  { value: 'MEMBER', label: 'Tout le monde' },
  { value: 'MODERATOR', label: 'Modérateurs' },
  { value: 'ADMIN', label: 'Admins' },
];

const LINK_STATE: Record<string, { label: string; cls: string }> = {
  active: { label: 'Actif', cls: 'bg-[rgba(16,185,129,0.12)] text-[#059669]' },
  expired: { label: 'Expiré', cls: 'bg-[var(--sat-hover)] text-[var(--sat-muted)]' },
  disabled: { label: 'Désactivé', cls: 'bg-[rgba(239,68,68,0.10)] text-[#B3261E]' },
  exhausted: { label: 'Épuisé', cls: 'bg-[rgba(245,158,11,0.14)] text-[#B45309]' },
};
const INVITE_STATUS: Record<string, string> = { PENDING: 'En attente', ACCEPTED: 'Acceptée', DECLINED: 'Refusée', CANCELLED: 'Annulée', EXPIRED: 'Expirée' };

const AUDIT_LABELS: Record<string, string> = {
  invite_sent: 'a invité', invite_accepted: 'a accepté l’invitation de', invite_declined: 'a refusé l’invitation de',
  invite_cancelled: 'a annulé l’invitation de', link_created: 'a créé un lien d’invitation', link_disabled: 'a désactivé un lien',
  link_enabled: 'a réactivé un lien', link_regenerated: 'a régénéré un lien', link_deleted: 'a supprimé un lien',
  joined_via_link: 'a rejoint la communauté', join_requested: 'a demandé à rejoindre', request_approved: 'a accepté la demande de',
  request_rejected: 'a refusé la demande de', member_banned: 'a banni', member_unbanned: 'a débanni',
  settings_updated: 'a modifié les autorisations', community_updated: 'a modifié la communauté', channel_created: 'a créé un salon',
  channel_deleted: 'a supprimé un salon', role_changed: 'a changé le rôle de', member_kicked: 'a exclu', member_muted: 'a rendu muet',
  member_unmuted: 'a levé la sourdine de', ownership_transferred: 'a transféré la propriété à', report_resolved: 'a traité un signalement visant',
  report_dismissed: 'a classé un signalement visant', report_reopened: 'a rouvert un signalement visant',
};

const EXPIRY_OPTIONS = [
  { value: 0, label: 'Jamais' }, { value: 1, label: '1 heure' }, { value: 24, label: '1 jour' }, { value: 24 * 7, label: '7 jours' }, { value: 24 * 30, label: '30 jours' },
];
const USES_OPTIONS = [0, 1, 5, 10, 25, 100];

function fmtDate(d: string) {
  return new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function dn(u: { nickname?: string | null; email?: string | null } | null | undefined) {
  return u?.nickname?.trim() || u?.email?.split('@')[0] || 'Inconnu';
}

/**
 * Réglages d'une communauté, en pleine page : menu à gauche (en haut sur
 * téléphone), une section à droite. Chaque section n'apparaît qu'à ceux qui
 * ont l'autorisation correspondante.
 */
export function CommunitySettings({ detail, initialSection, currentUserId, onClose, onChanged, onOpenMember, onLeave, onDelete }: {
  detail: CommunityDetail;
  initialSection?: SettingsSection;
  currentUserId?: string;
  onClose: () => void;
  onChanged: () => void | Promise<unknown>;
  onOpenMember: (userId: string) => void;
  onLeave: () => void;
  onDelete: () => void;
}) {
  const nav = NAV.filter((n) => n.visible(detail));
  const [section, setSection] = useState<SettingsSection>(
    initialSection && nav.some((n) => n.key === initialSection) ? initialSection : nav[0].key,
  );
  // Téléphone : le menu, puis la section en plein écran
  const [mobileOpen, setMobileOpen] = useState(!!initialSection);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const groups = Array.from(new Set(nav.map((n) => n.group)));
  const counts: Partial<Record<SettingsSection, number>> = { requests: detail.pendingRequests, reports: detail.openReports };
  const current = nav.find((n) => n.key === section)!;

  return (
    <div className="fixed inset-0 z-[9980] flex bg-[var(--sat-main)] sat-c-fade" role="dialog" aria-modal="true" aria-label="Réglages de la communauté">
      {/* ── Menu ── */}
      <aside className={cn('w-full md:w-72 flex-shrink-0 flex-col border-r border-[var(--sat-border)] bg-[var(--sat-panel)]', mobileOpen ? 'hidden md:flex' : 'flex')}>
        <div className="flex items-center gap-3 px-5 h-16 border-b border-[var(--sat-border)]">
          <CommunityAvatar name={detail.name} image={detail.image} size={36} />
          <div className="flex-1 min-w-0">
            <p className="font-bold text-[var(--sat-text)] truncate">{detail.name}</p>
            <p className="text-xs text-[var(--sat-muted)]">Réglages</p>
          </div>
          <button onClick={onClose} aria-label="Fermer les réglages" className="sat-c-press md:hidden w-10 h-10 rounded-full flex items-center justify-center bg-[var(--sat-hover)] text-[var(--sat-muted)]"><X size={18} /></button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {groups.map((g) => (
            <div key={g}>
              <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-widest text-[var(--sat-faint)]">{g}</p>
              <div className="space-y-1">
                {nav.filter((n) => n.group === g).map((n) => {
                  const active = n.key === section;
                  const count = counts[n.key] ?? 0;
                  return (
                    <button key={n.key} onClick={() => { setSection(n.key); setMobileOpen(true); }}
                      className={cn('sat-c-press w-full flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-xl text-left text-[15px] md:text-sm font-medium transition',
                        active ? 'md:bg-[var(--sat-active)] md:text-[var(--sat-text)] text-[var(--sat-text)]' : 'text-[var(--sat-muted)] hover:bg-[var(--sat-hover)] hover:text-[var(--sat-text)]',
                        n.key === 'danger' && 'text-[#B3261E] hover:text-[#B3261E]')}>
                      <n.icon size={18} strokeWidth={1.9} />
                      <span className="flex-1">{n.label}</span>
                      {count > 0 && <span className="min-w-6 h-6 px-2 rounded-full text-xs font-bold flex items-center justify-center bg-[#B3261E] text-white">{count}</span>}
                      <ChevronRight size={16} className="md:hidden text-[var(--sat-faint)]" />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* ── Section ── */}
      <main className={cn('flex-1 min-w-0 flex-col', mobileOpen ? 'flex' : 'hidden md:flex')}>
        <header className="h-16 flex items-center gap-3 px-4 md:px-10 border-b border-[var(--sat-border)] flex-shrink-0">
          <button onClick={() => setMobileOpen(false)} aria-label="Retour au menu" className="sat-c-press md:hidden w-10 h-10 rounded-full flex items-center justify-center bg-[var(--sat-hover)] text-[var(--sat-text)]">
            <ChevronRight size={18} className="rotate-180" />
          </button>
          <current.icon size={20} className="text-[var(--sat-accent)] hidden md:block" />
          <h1 className="flex-1 text-lg font-bold text-[var(--sat-text)] truncate">{current.label}</h1>
          <button onClick={onClose} aria-label="Fermer les réglages"
            className="sat-c-press hidden md:flex items-center gap-2 pl-3 pr-4 h-10 rounded-full text-sm font-semibold bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-[var(--sat-text)]">
            <X size={17} /> Fermer
          </button>
        </header>
        <div className="flex-1 overflow-y-auto">
          <div key={section} className="max-w-3xl mx-auto px-4 md:px-10 py-6 md:py-10 sat-c-rise">
            {section === 'general' && <GeneralSection detail={detail} onChanged={onChanged} />}
            {section === 'roles' && <RolesSection communityId={detail.id} />}
            {section === 'members' && <MembersSection detail={detail} currentUserId={currentUserId} onOpenMember={onOpenMember} />}
            {section === 'invites' && <InvitesSection detail={detail} />}
            {section === 'requests' && <RequestsSection communityId={detail.id} onChanged={onChanged} />}
            {section === 'reports' && <ReportsSection detail={detail} onOpenMember={onOpenMember} onChanged={onChanged} />}
            {section === 'bans' && <BansSection communityId={detail.id} />}
            {section === 'audit' && <AuditSection communityId={detail.id} />}
            {section === 'danger' && <DangerSection detail={detail} onLeave={onLeave} onDelete={onDelete} onOpenMembers={() => setSection('members')} />}
          </div>
        </div>
      </main>
    </div>
  );
}

// ── Petits éléments ───────────────────────────────────────────────────────────

function useFetch<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get(url); setData(r.data); setError(false); }
    catch { setError(true); }
    finally { setLoading(false); }
  }, [url]);
  useEffect(() => { void load(); }, [load]);
  return { data, setData, loading, error, reload: load };
}

function Intro({ children }: { children: ReactNode }) {
  return <p className="text-[15px] leading-relaxed text-[var(--sat-muted)] mb-8">{children}</p>;
}

function Block({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="mb-9">
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 mb-3 px-1">
          {title && <h2 className="text-[12px] font-bold uppercase tracking-widest text-[var(--sat-muted)]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function Empty({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text?: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-[var(--sat-border-2)] px-6 py-12 text-center">
      <Icon size={28} className="mx-auto text-[var(--sat-faint)]" />
      <p className="mt-3 font-semibold text-[var(--sat-text)]">{title}</p>
      {text && <p className="mt-1 text-sm text-[var(--sat-muted)]">{text}</p>}
    </div>
  );
}

function Loading() {
  return <div className="flex justify-center py-20"><Spinner size={26} /></div>;
}

function Btn({ children, onClick, tone = 'neutral', disabled, icon: Icon, small }: {
  children: ReactNode; onClick: () => void; tone?: 'primary' | 'neutral' | 'danger' | 'success' | 'ghost'; disabled?: boolean; icon?: LucideIcon; small?: boolean;
}) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={cn('sat-c-press inline-flex items-center justify-center gap-2 rounded-full font-bold transition disabled:opacity-40 whitespace-nowrap',
        small ? 'px-4 py-2 text-[13px]' : 'px-5 py-3 text-sm',
        tone === 'primary' && 'bg-[var(--sat-accent)] text-white hover:opacity-90',
        tone === 'neutral' && 'bg-[var(--sat-hover)] text-[var(--sat-text)] hover:bg-[var(--sat-active)]',
        tone === 'danger' && 'bg-[rgba(239,68,68,0.10)] text-[#B3261E] hover:bg-[rgba(239,68,68,0.16)]',
        tone === 'success' && 'bg-[#0F7A4E] text-white hover:opacity-90',
        tone === 'ghost' && 'text-[var(--sat-muted)] hover:bg-[var(--sat-hover)] hover:text-[var(--sat-text)]')}>
      {Icon && <Icon size={small ? 15 : 17} strokeWidth={2.1} />}
      {children}
    </button>
  );
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-3xl border border-[var(--sat-border)] bg-[var(--sat-surface)]', className)}>{children}</div>;
}

// ── Général ───────────────────────────────────────────────────────────────────

function GeneralSection({ detail, onChanged }: { detail: CommunityDetail; onChanged: () => void | Promise<unknown> }) {
  const [name, setName] = useState(detail.name);
  const [description, setDescription] = useState(detail.description ?? '');
  const [image, setImage] = useState(detail.image ?? '');
  const [rules, setRules] = useState<string[]>(() => {
    const list = (detail.rules ?? '').split('\n').map((r) => r.trim()).filter(Boolean);
    return list.length ? list : [''];
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const settings = useFetch<PermissionSettings>(`/communities/${detail.id}/invite-settings`);

  const cleanRules = rules.map((r) => r.trim()).filter(Boolean);
  const dirty = name.trim() !== detail.name || description.trim() !== (detail.description ?? '')
    || image !== (detail.image ?? '') || cleanRules.join('\n') !== (detail.rules ?? '').split('\n').map((r) => r.trim()).filter(Boolean).join('\n');

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData(); fd.append('file', file);
      const res = await api.post('/upload', fd);
      setImage(res.data.url);
    } catch (e) { toast(apiErrorMessage(e, 'Envoi de l’image impossible'), 'error'); }
    finally { setUploading(false); }
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.patch(`/communities/${detail.id}`, {
        name: name.trim(), description: description.trim(), image: image || '', rules: cleanRules.join('\n'),
      });
      await onChanged();
      toast('Communauté mise à jour', 'success');
    } catch (e) { toast(apiErrorMessage(e, 'Enregistrement impossible'), 'error'); }
    finally { setSaving(false); }
  };

  const setPolicy = async (joinPolicy: 'OPEN' | 'APPROVAL') => {
    try {
      const res = await api.patch(`/communities/${detail.id}/invite-settings`, { joinPolicy });
      settings.setData(res.data);
    } catch (e) { toast(apiErrorMessage(e, 'Réservé aux administrateurs'), 'error'); }
  };

  return (
    <>
      <Intro>Ce que tout le monde voit en arrivant : le nom, la photo, la présentation et les règles.</Intro>
      <Block title="Identité">
        <Card className="p-5 md:p-6">
          <div className="flex items-center gap-5">
            <button onClick={() => fileRef.current?.click()} className="sat-c-press relative group rounded-[30%] overflow-hidden" aria-label="Changer la photo">
              <CommunityAvatar name={name || detail.name} image={image || null} size={76} />
              <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 group-hover:opacity-100 transition">
                {uploading ? <Spinner size={18} /> : <Camera size={20} />}
              </span>
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
            <div className="flex flex-wrap gap-2.5">
              <Btn small icon={Camera} onClick={() => fileRef.current?.click()}>Changer la photo</Btn>
              {image && <Btn small tone="ghost" onClick={() => setImage('')}>Retirer</Btn>}
            </div>
          </div>
          <label className="block mt-6 mb-2 text-sm font-semibold text-[var(--sat-text)]">Nom</label>
          <input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} className={INPUT_CLASS} />
          <label className="block mt-5 mb-2 text-sm font-semibold text-[var(--sat-text)]">Présentation</label>
          <textarea value={description} maxLength={1000} rows={3} onChange={(e) => setDescription(e.target.value)}
            placeholder="En une ou deux phrases, à quoi sert cette communauté ?" className={cn(INPUT_CLASS, 'resize-none')} />
        </Card>
      </Block>

      <Block title="Règles" action={<span className="text-xs text-[var(--sat-faint)]">{cleanRules.length}/15</span>}>
        <Card className="p-3 md:p-4">
          <div className="space-y-2.5">
            {rules.map((rule, i) => (
              <div key={i} className="flex items-center gap-3 sat-c-rise">
                <span className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 bg-[var(--sat-active)] text-[var(--sat-accent)]">{i + 1}</span>
                <input value={rule} maxLength={180} placeholder="Ex. Sois bienveillant"
                  onChange={(e) => setRules((rs) => rs.map((r, j) => (j === i ? e.target.value : r)))}
                  className={INPUT_CLASS} />
                <button onClick={() => setRules((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : ['']))} aria-label="Retirer la règle"
                  className="sat-c-press w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-[var(--sat-faint)] hover:text-[#B3261E] hover:bg-[var(--sat-hover)]">
                  <X size={17} />
                </button>
              </div>
            ))}
          </div>
          {rules.length < 15 && (
            <button onClick={() => setRules((rs) => [...rs, ''])}
              className="sat-c-press mt-3 ml-11 inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold text-[var(--sat-accent)] hover:bg-[var(--sat-hover)]">
              <Plus size={16} /> Ajouter une règle
            </button>
          )}
        </Card>
      </Block>

      <div className="sticky bottom-0 -mx-4 md:-mx-10 px-4 md:px-10 py-4 mb-9 bg-gradient-to-t from-[var(--sat-main)] via-[var(--sat-main)] to-transparent flex justify-end gap-3">
        <Btn tone="primary" icon={Check} disabled={!dirty || saving || !name.trim()} onClick={save}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Btn>
      </div>

      <Block title="Comment rejoindre">
        {settings.data ? (
          <div className="grid sm:grid-cols-2 gap-3">
            {([['OPEN', 'Entrée directe', 'Un lien ou un code valide suffit.'], ['APPROVAL', 'Sur demande', 'Le lien crée une demande que l’équipe accepte ou refuse.']] as const).map(([value, label, hint]) => {
              const active = settings.data!.joinPolicy === value;
              return (
                <button key={value} onClick={() => setPolicy(value)}
                  className={cn('sat-c-press sat-c-lift text-left px-5 py-4 rounded-2xl border-2 transition',
                    active ? 'border-[var(--sat-accent)] bg-[var(--sat-active)]' : 'border-[var(--sat-border)] bg-[var(--sat-surface)]')}>
                  <span className="flex items-center justify-between">
                    <span className={cn('font-bold', active ? 'text-[var(--sat-accent)]' : 'text-[var(--sat-text)]')}>{label}</span>
                    {active && <Check size={18} className="text-[var(--sat-accent)]" />}
                  </span>
                  <span className="block mt-1 text-sm text-[var(--sat-muted)]">{hint}</span>
                </button>
              );
            })}
          </div>
        ) : <Loading />}
      </Block>
    </>
  );
}

// ── Rôles et autorisations ────────────────────────────────────────────────────

function RolesSection({ communityId }: { communityId: string }) {
  const { data, setData, loading, error } = useFetch<PermissionSettings>(`/communities/${communityId}/invite-settings`);
  const set = async (action: string, role: CommunityRole) => {
    const before = data;
    if (data) setData({ ...data, permissions: { ...data.permissions, [action]: role } });
    try {
      const res = await api.patch(`/communities/${communityId}/invite-settings`, { permissions: { [action]: role } });
      setData(res.data);
    } catch (e) { setData(before); toast(apiErrorMessage(e, 'Réservé aux administrateurs'), 'error'); }
  };
  if (loading) return <Loading />;
  if (error || !data) return <Empty icon={Shield} title="Section réservée aux administrateurs" />;
  return (
    <>
      <Intro>Quatre rôles, du plus fort au plus simple : propriétaire, admin, modérateur, membre. Choisis à partir de quel rôle chaque action est permise. Le propriétaire peut toujours tout faire.</Intro>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-9">
        {(['OWNER', 'ADMIN', 'MODERATOR', 'MEMBER'] as CommunityRole[]).map((r) => (
          <div key={r} className="rounded-2xl px-4 py-3.5 border border-[var(--sat-border)] bg-[var(--sat-surface)] flex items-center gap-2.5">
            <RoleIcon role={r} size={16} />
            <span className="text-sm font-semibold text-[var(--sat-text)]">{ROLE_LABELS[r]}</span>
          </div>
        ))}
      </div>
      {PERMISSION_GROUPS.map((g) => (
        <Block key={g.title} title={g.title}>
          <Card className="divide-y divide-[var(--sat-border)]">
            {g.items.map((item) => (
              <div key={item.action} className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-semibold text-[var(--sat-text)]">{item.label}</p>
                  <p className="text-sm text-[var(--sat-muted)]">{item.hint}</p>
                </div>
                <div className="inline-flex p-1 rounded-full bg-[var(--sat-hover)] self-start lg:self-auto">
                  {ROLE_STEPS.map((step) => {
                    const active = data.permissions[item.action] === step.value;
                    return (
                      <button key={step.value} onClick={() => set(item.action, step.value)}
                        className={cn('sat-c-press px-3.5 py-2 rounded-full text-[13px] font-semibold transition whitespace-nowrap',
                          active ? 'bg-[var(--sat-surface)] text-[var(--sat-accent)] shadow-sm' : 'text-[var(--sat-muted)] hover:text-[var(--sat-text)]')}>
                        {step.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </Card>
        </Block>
      ))}
    </>
  );
}

// ── Membres ───────────────────────────────────────────────────────────────────

function MembersSection({ detail, currentUserId, onOpenMember }: { detail: CommunityDetail; currentUserId?: string; onOpenMember: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [role, setRole] = useState<CommunityRole | 'ALL'>('ALL');
  const list = useMemo(() => detail.members
    .filter((m) => role === 'ALL' || m.role === role)
    .filter((m) => !q.trim() || dn(m.user).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => ({ OWNER: 3, ADMIN: 2, MODERATOR: 1, MEMBER: 0 }[b.role] - { OWNER: 3, ADMIN: 2, MODERATOR: 1, MEMBER: 0 }[a.role]) || dn(a.user).localeCompare(dn(b.user))),
  [detail.members, q, role]);
  return (
    <>
      <Intro>Touche un membre pour voir sa fiche : lui écrire, changer son rôle, le rendre muet, l’exclure ou le bannir selon tes droits.</Intro>
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <label className="relative flex-1">
          <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--sat-faint)]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un membre" className={cn(INPUT_CLASS, 'pl-11 py-3 rounded-full')} />
        </label>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(['ALL', 'ADMIN', 'MODERATOR', 'MEMBER'] as const).map((r) => (
            <button key={r} onClick={() => setRole(r)}
              className={cn('sat-c-press px-4 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap transition',
                role === r ? 'bg-[var(--sat-accent)] text-white' : 'bg-[var(--sat-hover)] text-[var(--sat-text)] hover:bg-[var(--sat-active)]')}>
              {r === 'ALL' ? `Tous · ${detail.members.length}` : ROLE_LABELS[r] + 's'}
            </button>
          ))}
        </div>
      </div>
      {list.length === 0 ? <Empty icon={Users} title="Aucun membre trouvé" /> : (
        <Card className="divide-y divide-[var(--sat-border)] overflow-hidden">
          {list.map((m) => {
            const muted = m.mutedUntil && new Date(m.mutedUntil) > new Date();
            return (
              <button key={m.id} onClick={() => onOpenMember(m.user.id)}
                className="w-full flex items-center gap-4 px-5 py-3.5 text-left transition hover:bg-[var(--sat-hover)]">
                <Avatar user={m.user} size="sm" className="w-11 h-11" />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-[var(--sat-text)] truncate">{dn(m.user)}{m.user.id === currentUserId && <span className="text-[var(--sat-faint)] font-normal"> (toi)</span>}</span>
                  <span className="block text-xs text-[var(--sat-muted)]">Depuis le {new Date(m.joinedAt).toLocaleDateString('fr-FR')}</span>
                </span>
                {muted && <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[rgba(245,158,11,0.14)] text-[#B45309]"><BellOff size={12} /> Muet</span>}
                {m.role !== 'MEMBER' && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[var(--sat-hover)] text-[var(--sat-text)]"><RoleIcon role={m.role} /> {ROLE_LABELS[m.role]}</span>
                )}
                <ChevronRight size={17} className="text-[var(--sat-faint)]" />
              </button>
            );
          })}
        </Card>
      )}
    </>
  );
}

// ── Invitations et codes ─────────────────────────────────────────────────────

function InvitesSection({ detail }: { detail: CommunityDetail }) {
  const links = useFetch<LinkRow[]>(`/communities/${detail.id}/invite-links`);
  const invites = useFetch<InviteRow[]>(`/communities/${detail.id}/invitations`);
  const [creating, setCreating] = useState(false);
  const [label, setLabel] = useState('');
  const [expires, setExpires] = useState(24 * 7);
  const [maxUses, setMaxUses] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const canManageLinks = can(detail, 'manageLinks');

  const create = async () => {
    try {
      await api.post(`/communities/${detail.id}/invite-links`, {
        label: label.trim() || undefined, expiresInHours: expires || null, maxUses: maxUses || null,
      });
      setCreating(false); setLabel('');
      await links.reload();
      toast('Nouveau code créé', 'success');
    } catch (e) { toast(apiErrorMessage(e, 'Création impossible'), 'error'); }
  };
  const act = async (id: string, action: 'disable' | 'enable' | 'regenerate' | 'delete') => {
    try {
      if (action === 'delete') await api.delete(`/communities/${detail.id}/invite-links/${id}`);
      else await api.patch(`/communities/${detail.id}/invite-links/${id}`, { action });
      await links.reload();
    } catch (e) { toast(apiErrorMessage(e, 'Action refusée'), 'error'); }
  };
  const copy = async (text: string, what: string) => {
    try { await navigator.clipboard.writeText(text); toast(`${what} copié`, 'success'); }
    catch { toast('Copie impossible', 'error'); }
  };
  const cancelInvite = async (id: string) => {
    try { await api.delete(`/communities/${detail.id}/invitations/${id}`); await invites.reload(); }
    catch (e) { toast(apiErrorMessage(e, 'Action refusée'), 'error'); }
  };

  return (
    <>
      <Intro>Chaque invitation a un lien à partager et un code court à dicter ou à taper dans « Rejoindre avec un code ». Tu peux limiter sa durée et son nombre d’utilisations, le couper ou le supprimer à tout moment.</Intro>

      <Block title="Liens et codes" action={!creating && <Btn small tone="primary" icon={Plus} onClick={() => setCreating(true)}>Nouveau code</Btn>}>
        {creating && (
          <Card className="p-5 md:p-6 mb-4 sat-c-pop">
            <p className="font-bold text-[var(--sat-text)] mb-4">Nouvelle invitation</p>
            <label className="block mb-2 text-sm font-semibold text-[var(--sat-text)]">Nom (pour t’y retrouver)</label>
            <input value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} placeholder="Ex. Affiche du salon, Groupe des voisins" className={INPUT_CLASS} />
            <div className="grid sm:grid-cols-2 gap-5 mt-5">
              <div>
                <p className="mb-2 text-sm font-semibold text-[var(--sat-text)]">Expire après</p>
                <div className="flex flex-wrap gap-2">
                  {EXPIRY_OPTIONS.map((o) => (
                    <Chip key={o.value} active={expires === o.value} onClick={() => setExpires(o.value)}>{o.label}</Chip>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold text-[var(--sat-text)]">Utilisations</p>
                <div className="flex flex-wrap gap-2">
                  {USES_OPTIONS.map((o) => (
                    <Chip key={o} active={maxUses === o} onClick={() => setMaxUses(o)}>{o === 0 ? 'Illimitées' : o}</Chip>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <Btn tone="ghost" onClick={() => setCreating(false)}>Annuler</Btn>
              <Btn tone="primary" icon={Check} onClick={create}>Créer</Btn>
            </div>
          </Card>
        )}
        {links.loading ? <Loading /> : !links.data?.length ? (
          <Empty icon={KeyRound} title="Aucun code pour l’instant" text="Crée un code pour inviter sans passer par les amis." />
        ) : (
          <div className="space-y-3 sat-c-stagger">
            {links.data.map((l) => {
              const st = LINK_STATE[l.state] ?? LINK_STATE.active;
              const url = `${typeof window !== 'undefined' ? window.location.origin : ''}/communities/join/${l.token}`;
              return (
                <Card key={l.id} className={cn('p-5', l.state !== 'active' && 'opacity-75')}>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xl font-bold tracking-[0.12em] text-[var(--sat-text)]">{formatInviteCode(l.code)}</span>
                        <span className={cn('px-2.5 py-1 rounded-full text-[11px] font-bold', st.cls)}>{st.label}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-[var(--sat-muted)]">
                        {l.label ? <b className="font-semibold text-[var(--sat-text)]">{l.label} · </b> : null}
                        {l.uses}{l.maxUses ? `/${l.maxUses}` : ''} utilisation{l.uses > 1 ? 's' : ''}
                        {' · '}{l.expiresAt ? `expire ${fmtDate(l.expiresAt)}` : 'sans expiration'}
                      </p>
                      <p className="text-xs text-[var(--sat-faint)] mt-0.5">Créé par {dn(l.creator)} le {fmtDate(l.createdAt)}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Btn small icon={Copy} onClick={() => copy(formatInviteCode(l.code), 'Code')}>Code</Btn>
                      <Btn small icon={Link2} onClick={() => copy(url, 'Lien')}>Lien</Btn>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-[var(--sat-border)] flex flex-wrap items-center gap-2">
                    <button onClick={() => setExpanded(expanded === l.id ? null : l.id)}
                      className="sat-c-press mr-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-[13px] font-semibold text-[var(--sat-muted)] hover:bg-[var(--sat-hover)]">
                      <Users size={15} /> Qui l’a utilisé ({l.joins.length})
                    </button>
                    {canManageLinks && (
                      <>
                        {l.state === 'disabled'
                          ? <Btn small tone="ghost" onClick={() => act(l.id, 'enable')}>Réactiver</Btn>
                          : <Btn small tone="ghost" onClick={() => act(l.id, 'disable')}>Désactiver</Btn>}
                        <Btn small tone="ghost" icon={RefreshCw} onClick={() => act(l.id, 'regenerate')}>Nouveau code</Btn>
                        <Btn small tone="danger" icon={Trash2} onClick={() => act(l.id, 'delete')}>Supprimer</Btn>
                      </>
                    )}
                  </div>
                  {expanded === l.id && (
                    <div className="mt-3 space-y-2 sat-c-rise">
                      {l.joins.length === 0 && <p className="text-sm text-[var(--sat-faint)] px-1">Personne n’a encore utilisé ce code.</p>}
                      {l.joins.map((j) => (
                        <div key={j.id} className="flex items-center gap-3 px-1">
                          <Avatar user={j.user} size="xs" className="w-8 h-8" />
                          <span className="text-sm font-medium text-[var(--sat-text)]">{dn(j.user)}</span>
                          <span className="text-xs text-[var(--sat-faint)] ml-auto">{fmtDate(j.joinedAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </Block>

      <Block title="Invitations envoyées">
        {invites.loading ? <Loading /> : !invites.data?.length ? (
          <Empty icon={Inbox} title="Aucune invitation directe" text="Utilise « Inviter » pour en envoyer à tes amis." />
        ) : (
          <Card className="divide-y divide-[var(--sat-border)]">
            {invites.data.map((i) => (
              <div key={i.id} className="flex items-center gap-4 px-5 py-3.5">
                <Avatar user={i.invitee} size="sm" className="w-10 h-10" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-[var(--sat-text)] truncate">{dn(i.invitee)}</p>
                  <p className="text-xs text-[var(--sat-muted)] truncate">Par {dn(i.inviter)} · {fmtDate(i.createdAt)}</p>
                </div>
                <span className="text-xs font-semibold text-[var(--sat-muted)]">{INVITE_STATUS[i.status] ?? i.status}</span>
                {i.status === 'PENDING' && <Btn small tone="danger" onClick={() => cancelInvite(i.id)}>Annuler</Btn>}
              </div>
            ))}
          </Card>
        )}
      </Block>
    </>
  );
}

function Chip({ children, active, onClick }: { children: ReactNode; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className={cn('sat-c-press px-3.5 py-2 rounded-full text-[13px] font-semibold transition',
        active ? 'bg-[var(--sat-accent)] text-white' : 'bg-[var(--sat-hover)] text-[var(--sat-text)] hover:bg-[var(--sat-active)]')}>
      {children}
    </button>
  );
}

// ── Demandes ──────────────────────────────────────────────────────────────────

function RequestsSection({ communityId, onChanged }: { communityId: string; onChanged: () => void | Promise<unknown> }) {
  const { data, loading, reload } = useFetch<RequestRow[]>(`/communities/${communityId}/join-requests`);
  const respond = async (id: string, approve: boolean) => {
    try {
      await api.post(`/communities/${communityId}/join-requests/${id}/${approve ? 'approve' : 'reject'}`);
      await reload(); await onChanged();
    } catch (e) { toast(apiErrorMessage(e, 'Action refusée'), 'error'); }
  };
  if (loading) return <Loading />;
  return (
    <>
      <Intro>Quand l’adhésion est « sur demande », chaque personne qui utilise un lien attend ici ton accord.</Intro>
      {!data?.length ? <Empty icon={Inbox} title="Aucune demande en attente" /> : (
        <div className="space-y-3 sat-c-stagger">
          {data.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <Avatar user={r.user} size="md" className="w-12 h-12" />
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--sat-text)] truncate">{dn(r.user)}</p>
                    <p className="text-sm text-[var(--sat-muted)]">
                      Sur Saturn depuis le {new Date(r.user.createdAt).toLocaleDateString('fr-FR')}
                      {r.mutualFriendsCount > 0 && <> · <b className="text-[var(--sat-accent)]">{r.mutualFriendsCount} ami{r.mutualFriendsCount > 1 ? 's' : ''} en commun</b></>}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2.5">
                  <Btn small tone="success" icon={Check} onClick={() => respond(r.id, true)}>Accepter</Btn>
                  <Btn small tone="danger" onClick={() => respond(r.id, false)}>Refuser</Btn>
                </div>
              </div>
              {r.message && <p className="mt-4 px-4 py-3 rounded-2xl text-sm italic bg-[var(--sat-hover)] text-[var(--sat-text)]">« {r.message} »</p>}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

// ── Signalements ──────────────────────────────────────────────────────────────

export function ReportCard({ r, onResolve, onOpenMember, busy, canDeleteMessage = true }: {
  r: ReportRow;
  canDeleteMessage?: boolean;
  onResolve?: (status: 'RESOLVED' | 'DISMISSED' | 'OPEN', opts?: { deleteMessage?: boolean }) => void;
  onOpenMember?: (id: string) => void;
  busy?: boolean;
}) {
  const s = r.snapshot ?? {};
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-[rgba(239,68,68,0.10)] text-[#B3261E]">{REASON_LABEL[r.reason] ?? r.reason}</span>
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-[var(--sat-hover)] text-[var(--sat-muted)]">{TARGET_LABEL[r.targetType]}</span>
        {(r.sameTargetCount ?? 1) > 1 && (
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[rgba(245,158,11,0.14)] text-[#B45309]">{r.sameTargetCount} signalements sur cette personne</span>
        )}
        <span className="ml-auto text-xs text-[var(--sat-faint)]">{fmtDate(r.createdAt)}</span>
      </div>

      {r.targetUser && (
        <button onClick={() => onOpenMember?.(r.targetUser!.id)} disabled={!onOpenMember}
          className="mt-4 flex items-center gap-3 text-left rounded-2xl -mx-1 px-1 py-1 enabled:hover:bg-[var(--sat-hover)]">
          <Avatar user={r.targetUser} size="sm" className="w-10 h-10" />
          <span>
            <span className="block font-semibold text-[var(--sat-text)]">{dn(r.targetUser)}</span>
            <span className="block text-xs text-[var(--sat-muted)]">{r.targetType === 'MESSAGE' ? `Auteur du message${s.channel ? ` dans #${s.channel}` : ''}` : r.targetType === 'USER' ? 'Personne signalée' : 'Responsable'}</span>
          </span>
        </button>
      )}
      {r.targetType === 'MESSAGE' && (
        <blockquote className="mt-3 px-4 py-3 rounded-2xl text-[15px] leading-relaxed bg-[var(--sat-hover)] text-[var(--sat-text)] border-l-4 border-[#B3261E] whitespace-pre-wrap break-words">
          {s.content || (s.fileName ? `Pièce jointe : ${s.fileName}` : <i className="text-[var(--sat-muted)]">Message sans texte</i>)}
        </blockquote>
      )}
      {(r.targetType === 'GROUP' || r.targetType === 'COMMUNITY') && (
        <p className="mt-3 text-sm text-[var(--sat-text)]"><b>{s.name}</b>{s.members ? ` · ${s.members} membres` : ''}{s.description ? ` — ${s.description}` : ''}</p>
      )}
      {r.details && <p className="mt-3 text-sm text-[var(--sat-muted)]"><b className="text-[var(--sat-text)]">Précisions :</b> {r.details}</p>}
      <p className="mt-2 text-xs text-[var(--sat-faint)]">Signalé par {dn(r.reporter)}</p>

      {r.status !== 'OPEN' ? (
        <div className="mt-4 pt-4 border-t border-[var(--sat-border)] flex flex-wrap items-center gap-3">
          <span className="text-sm text-[var(--sat-muted)]">
            {r.status === 'RESOLVED' ? 'Traité' : 'Classé sans suite'}{r.resolvedBy ? ` par ${dn(r.resolvedBy)}` : ''}{r.resolvedAt ? `, ${fmtDate(r.resolvedAt)}` : ''}{r.resolution ? ` — ${r.resolution}` : ''}
          </span>
          {onResolve && <span className="ml-auto"><Btn small tone="ghost" onClick={() => onResolve('OPEN')}>Rouvrir</Btn></span>}
        </div>
      ) : onResolve && (
        <div className="mt-5 pt-4 border-t border-[var(--sat-border)] flex flex-wrap gap-2.5">
          {canDeleteMessage && r.targetType === 'MESSAGE' && r.messageId && (
            <Btn small tone="danger" icon={Trash2} disabled={busy} onClick={() => onResolve('RESOLVED', { deleteMessage: true })}>Supprimer le message</Btn>
          )}
          {r.targetUser && onOpenMember && <Btn small icon={Shield} disabled={busy} onClick={() => onOpenMember(r.targetUser!.id)}>Sanctionner…</Btn>}
          <Btn small tone="success" icon={Check} disabled={busy} onClick={() => onResolve('RESOLVED')}>Marquer traité</Btn>
          <Btn small tone="ghost" disabled={busy} onClick={() => onResolve('DISMISSED')}>Sans suite</Btn>
        </div>
      )}
    </Card>
  );
}

function ReportsSection({ detail, onOpenMember, onChanged }: { detail: CommunityDetail; onOpenMember: (id: string) => void; onChanged: () => void | Promise<unknown> }) {
  const [tab, setTab] = useState<'open' | 'closed'>('open');
  const { data, loading, reload } = useFetch<ReportRow[]>(`/communities/${detail.id}/reports?status=${tab}`);
  const [busy, setBusy] = useState<string | null>(null);
  const resolve = async (id: string, status: 'RESOLVED' | 'DISMISSED' | 'OPEN', opts?: { deleteMessage?: boolean }) => {
    setBusy(id);
    try {
      await api.patch(`/communities/${detail.id}/reports/${id}`, { status, ...opts });
      toast(status === 'OPEN' ? 'Signalement rouvert' : opts?.deleteMessage ? 'Message supprimé, signalement traité' : 'Signalement clos', 'success');
      await reload(); await onChanged();
    } catch (e) { toast(apiErrorMessage(e, 'Action refusée'), 'error'); }
    finally { setBusy(null); }
  };
  // Membres encore présents : la fiche permet de sanctionner
  const memberIds = new Set(detail.members.map((m) => m.user.id));
  return (
    <>
      <Intro>Les signalements faits dans la communauté (un membre, un message d’un salon) arrivent ici. Celui qui a signalé reste anonyme pour la personne visée.</Intro>
      <div className="inline-flex p-1 rounded-full bg-[var(--sat-hover)] mb-6">
        {(['open', 'closed'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={cn('sat-c-press px-5 py-2.5 rounded-full text-sm font-semibold transition',
              tab === t ? 'bg-[var(--sat-surface)] text-[var(--sat-text)] shadow-sm' : 'text-[var(--sat-muted)]')}>
            {t === 'open' ? 'À examiner' : 'Traités'}
          </button>
        ))}
      </div>
      {loading ? <Loading /> : !data?.length ? (
        <Empty icon={Flag} title={tab === 'open' ? 'Rien à examiner' : 'Aucun signalement traité'} text={tab === 'open' ? 'Tout est calme pour le moment.' : undefined} />
      ) : (
        <div className="space-y-4 sat-c-stagger">
          {data.map((r) => (
            <ReportCard key={r.id} r={r} busy={busy === r.id}
              onResolve={(status, opts) => resolve(r.id, status, opts)}
              onOpenMember={r.targetUser && memberIds.has(r.targetUser.id) ? onOpenMember : undefined} />
          ))}
        </div>
      )}
    </>
  );
}

// ── Bannis ────────────────────────────────────────────────────────────────────

function BansSection({ communityId }: { communityId: string }) {
  const { data, loading, reload } = useFetch<BanRow[]>(`/communities/${communityId}/bans`);
  const unban = async (userId: string) => {
    try { await api.delete(`/communities/${communityId}/bans/${userId}`); await reload(); toast('Bannissement levé', 'success'); }
    catch (e) { toast(apiErrorMessage(e, 'Action refusée'), 'error'); }
  };
  if (loading) return <Loading />;
  return (
    <>
      <Intro>Une personne bannie ne peut plus revenir, même avec un lien ou un code. Tu peux lever le bannissement ici.</Intro>
      {!data?.length ? <Empty icon={Ban} title="Personne n’est banni" /> : (
        <Card className="divide-y divide-[var(--sat-border)]">
          {data.map((b) => (
            <div key={b.id} className="flex items-center gap-4 px-5 py-4">
              <Avatar user={b.user} size="sm" className="w-10 h-10" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[var(--sat-text)] truncate">{dn(b.user)}</p>
                <p className="text-xs text-[var(--sat-muted)] truncate">{fmtDate(b.createdAt)}{b.reason ? ` · ${b.reason}` : ''}</p>
              </div>
              <Btn small onClick={() => unban(b.user.id)}>Lever</Btn>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}

// ── Journal ───────────────────────────────────────────────────────────────────

function AuditSection({ communityId }: { communityId: string }) {
  const { data, loading } = useFetch<AuditRow[]>(`/communities/${communityId}/audit-log`);
  if (loading) return <Loading />;
  return (
    <>
      <Intro>Tout ce que l’équipe a fait : invitations, rôles, exclusions, sourdines, salons et signalements.</Intro>
      {!data?.length ? <Empty icon={History} title="Journal vide" /> : (
        <ol className="relative border-l-2 border-[var(--sat-border)] ml-4 space-y-5">
          {data.map((e) => (
            <li key={e.id} className="pl-6 relative">
              <span className="absolute -left-[17px] top-0.5"><Avatar user={e.actor ?? {}} size="xs" className="w-8 h-8 ring-4 ring-[var(--sat-main)]" /></span>
              <p className="text-[15px] text-[var(--sat-text)] leading-snug">
                <b>{dn(e.actor)}</b> {AUDIT_LABELS[e.action] ?? e.action}{e.target && <> <b>{dn(e.target)}</b></>}
                {e.action === 'role_changed' && e.metadata?.to ? <> : {ROLE_LABELS[e.metadata.to as CommunityRole] ?? String(e.metadata.to)}</> : null}
                {(e.action === 'channel_created' || e.action === 'channel_deleted') && e.metadata?.name ? <> #{String(e.metadata.name)}</> : null}
              </p>
              <p className="text-xs text-[var(--sat-faint)] mt-0.5">{fmtDate(e.createdAt)}</p>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

// ── Zone sensible ─────────────────────────────────────────────────────────────

function DangerSection({ detail, onLeave, onDelete, onOpenMembers }: { detail: CommunityDetail; onLeave: () => void; onDelete: () => void; onOpenMembers: () => void }) {
  const isOwner = detail.myRole === 'OWNER';
  return (
    <>
      <Intro>Des actions qui ne se défont pas facilement. Prends ton temps.</Intro>
      <div className="space-y-4">
        {isOwner && (
          <Card className="p-5 md:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <p className="font-bold text-[var(--sat-text)]">Transférer la propriété</p>
              <p className="text-sm text-[var(--sat-muted)] mt-1">Ouvre la fiche d’un membre, puis « Transférer la propriété ». Tu restes admin.</p>
            </div>
            <Btn icon={Users} onClick={onOpenMembers}>Choisir un membre</Btn>
          </Card>
        )}
        {!isOwner && (
          <Card className="p-5 md:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <p className="font-bold text-[var(--sat-text)]">Quitter la communauté</p>
              <p className="text-sm text-[var(--sat-muted)] mt-1">Tu pourras revenir avec une nouvelle invitation.</p>
            </div>
            <Btn tone="danger" onClick={onLeave}>Quitter</Btn>
          </Card>
        )}
        {isOwner && (
          <Card className="p-5 md:p-6 flex flex-col sm:flex-row sm:items-center gap-4 border-[rgba(239,68,68,0.35)]">
            <div className="flex-1">
              <p className="font-bold text-[#B3261E]">Supprimer la communauté</p>
              <p className="text-sm text-[var(--sat-muted)] mt-1">Les salons et tous leurs messages disparaissent pour tout le monde.</p>
            </div>
            <Btn tone="danger" icon={Trash2} onClick={onDelete}>Supprimer</Btn>
          </Card>
        )}
      </div>
    </>
  );
}
