'use client';

import { useEffect, useState } from 'react';
import {
  Bell, BellOff, ChevronRight, Download, Eraser, Heart, HeartOff, ListPlus, Lock, Plus, Share2, UserPlus,
} from 'lucide-react';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { toast } from '@/components/ui/Toast';
import { isMuted, useChatStore, type Conversation, type ConversationSettings } from '@/store/chatStore';
import { useChatExtrasStore } from '@/store/chatExtrasStore';
import { updateConversationSettings } from './ConversationMenu';
import { SendProfileModal } from '@/components/profile/SendProfileModal';
import { CreateGroupModal } from '@/components/chat/CreateGroupModal';
import {
  AddToGroupDialog, ConfirmDialog, GroupAvatar, ListPickerDialog, LockCodeDialog, Modal,
} from './ChatDialogs';

interface Contact { id: string; nickname?: string | null; email?: string | null; image?: string | null; avatarColor?: string | null }

interface CommonGroup {
  id: string;
  name: string | null;
  image: string | null;
  participants: { role: string; user: { id: string; nickname?: string | null } }[];
}

/** Une ligne de réglage, façon cartes groupées des messageries mobiles. */
function Row({ icon, label, value, onClick, danger, accent, trailing, last }: {
  icon?: React.ReactNode; label: string; value?: string; onClick?: () => void;
  danger?: boolean; accent?: boolean; trailing?: React.ReactNode; last?: boolean;
}) {
  const color = danger ? 'var(--sat-danger, #B3261E)' : accent ? 'var(--sat-accent)' : 'var(--sat-text)';
  return (
    <button type="button" onClick={onClick}
      className="w-full flex items-center gap-3 pl-3.5 text-left transition hover:bg-[var(--sat-hover)] focus-visible:bg-[var(--sat-hover)] focus-visible:outline-none">
      {icon && <span className="flex-shrink-0" style={{ color: danger ? color : 'var(--sat-muted)' }}>{icon}</span>}
      <span className="flex-1 min-w-0 flex items-center gap-2 py-3 pr-3.5"
        style={{ borderBottom: last ? 'none' : '1px solid var(--sat-border)' }}>
        <span className="flex-1 min-w-0 truncate text-[14px] font-medium" style={{ color }}>{label}</span>
        {value && <span className="text-[12px] truncate max-w-[45%]" style={{ color: 'var(--sat-faint)' }}>{value}</span>}
        {trailing ?? (onClick && !danger && !accent && <ChevronRight size={16} style={{ color: 'var(--sat-faint)' }} />)}
      </span>
    </button>
  );
}

export function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border)' }}>
      {children}
    </div>
  );
}

function Toggle({ on }: { on: boolean }) {
  return (
    <span aria-hidden className="relative w-10 h-6 rounded-full transition-colors flex-shrink-0"
      style={{ background: on ? 'var(--sat-accent)' : 'var(--sat-active)' }}>
      <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-[left]"
        style={{ left: on ? 18 : 2 }} />
    </span>
  );
}

function muteLabel(s: ConversationSettings | null | undefined) {
  if (!isMuted(s)) return 'Activées';
  const until = new Date(s!.mutedUntil!);
  if (until.getFullYear() > 9000) return 'Coupées';
  return `Coupées jusqu’à ${until.toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`;
}

/** Nom de fichier lisible pour l'export (le navigateur ne voit pas l'en-tête du serveur). */
function exportFileName(title: string) {
  const slug = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `saturn-${slug || 'discussion'}.txt`;
}

/** Télécharge la discussion au format texte (« Exporter la discussion »). */
export async function exportConversation(conversationId: string, title: string) {
  try {
    const res = await api.get<Blob>(`/conversations/${conversationId}/export`, {
      params: { tz: new Date().getTimezoneOffset() },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName(title);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Discussion exportée', 'success');
  } catch (err) {
    toast(apiErrorMessage(err, 'Export impossible'), 'error');
  }
}

/** Efface la discussion pour soi : les anciens messages disparaissent de cet écran. */
export async function clearConversation(conversationId: string) {
  try {
    const { data } = await api.post<ConversationSettings>(`/conversations/${conversationId}/clear`);
    const store = useChatStore.getState();
    store.patchConversation(conversationId, { mySettings: data, messages: [] });
    store.setMessages(conversationId, [], { hasMore: false, nextCursor: null });
    store.clearUnread(conversationId);
    toast('Discussion effacée', 'success');
  } catch (err) {
    toast(apiErrorMessage(err, 'Effacement impossible'), 'error');
  }
}

/**
 * Verrouille ou déverrouille une discussion. La première fois, on choisit le
 * code secret ; pour déverrouiller, le code est redemandé.
 */
export function useLockToggle(conv: Conversation | undefined) {
  const { lockEnabled, loadLock } = useChatExtrasStore();
  const [dialog, setDialog] = useState<'create' | 'verify' | null>(null);
  useEffect(() => { if (lockEnabled === null) loadLock().catch(() => {}); }, [lockEnabled, loadLock]);
  const locked = !!conv?.mySettings?.lockedAt;

  const toggle = () => {
    if (!conv) return;
    if (locked) setDialog('verify');
    else if (!lockEnabled) setDialog('create');
    else void updateConversationSettings(conv, { locked: true });
  };

  const element = dialog && conv ? (
    <LockCodeDialog mode={dialog} onClose={() => setDialog(null)}
      onDone={(code) => {
        setDialog(null);
        void updateConversationSettings(conv, locked ? { locked: false, lockCode: code } : { locked: true });
      }} />
  ) : null;

  return { locked, toggle, element };
}

/** Notifications de la discussion et verrouillage (fiche contact). */
export function ContactSettingsCard({ conv }: { conv: Conversation }) {
  const [muteOpen, setMuteOpen] = useState(false);
  const muted = isMuted(conv.mySettings);
  const lock = useLockToggle(conv);

  return (
    <>
      <Card>
        <Row icon={muted ? <BellOff size={18} /> : <Bell size={18} />} label="Notifications" value={muteLabel(conv.mySettings)}
          onClick={() => (muted ? void updateConversationSettings(conv, { mute: 'off' }) : setMuteOpen(true))} />
        <Row icon={<Lock size={18} />} label="Verrouiller la discussion" onClick={lock.toggle} last
          trailing={<Toggle on={lock.locked} />} />
      </Card>
      <p className="text-[11px] leading-snug px-1 -mt-2" style={{ color: 'var(--sat-faint)' }}>
        {lock.locked
          ? 'Cette discussion est rangée dans « Discussions verrouillées » et s’ouvre avec ton code secret.'
          : 'Verrouillée, elle quitte la liste et s’ouvre seulement avec ton code secret.'}
      </p>
      {lock.element}
      {muteOpen && (
        <Modal icon={<BellOff size={18} />} title="Mettre en sourdine"
          subtitle="Tu ne seras plus notifié des nouveaux messages de cette discussion."
          onClose={() => setMuteOpen(false)}>
          <div className="-mx-2">
            {([['8h', '8 heures'], ['1w', '1 semaine'], ['always', 'Toujours']] as const).map(([key, label]) => (
              <button key={key} onClick={() => { setMuteOpen(false); void updateConversationSettings(conv, { mute: key }); }}
                className="w-full px-3 py-3 rounded-2xl text-left text-[15px] font-medium hover:bg-[var(--sat-hover)] transition">
                {label}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}

/** Groupes en commun, créer un groupe avec le contact, l'ajouter à un groupe. */
export function CommonGroupsSection({ contact, contactName, currentUserId, friends }: {
  contact: Contact; contactName: string; currentUserId: string; friends: Contact[];
}) {
  const setCurrentConversationId = useChatStore((s) => s.setCurrentConversationId);
  const setConversations = useChatStore((s) => s.setConversations);
  const [groups, setGroups] = useState<CommonGroup[] | null>(null);
  const [dialog, setDialog] = useState<'create' | 'add' | null>(null);

  useEffect(() => {
    let alive = true;
    api.get<CommonGroup[]>(`/conversations/common/${contact.id}`)
      .then((r) => { if (alive) setGroups(r.data); })
      .catch(() => { if (alive) setGroups([]); });
    return () => { alive = false; };
  }, [contact.id]);

  const firstName = contactName.split(' ')[0];
  const count = groups?.length ?? 0;
  const title = groups === null ? 'Groupes en commun'
    : count === 0 ? 'Aucun groupe en commun'
      : count === 1 ? '1 groupe en commun' : `${count} groupes en commun`;

  const circle = (icon: React.ReactNode) => (
    <span className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
      style={{ background: 'var(--sat-hover)', color: 'var(--sat-text)' }}>{icon}</span>
  );

  return (
    <div>
      <p className="text-[13px] font-bold px-1 mb-2" style={{ color: 'var(--sat-text)' }}>{title}</p>
      <Card>
        <button onClick={() => setDialog('create')} className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--sat-hover)] transition">
          {circle(<Plus size={19} />)}
          <span className="text-[14px] font-medium truncate">Créer un groupe avec {firstName}</span>
        </button>
        <button onClick={() => setDialog('add')} className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--sat-hover)] transition"
          style={{ borderTop: '1px solid var(--sat-border)' }}>
          {circle(<UserPlus size={18} />)}
          <span className="text-[14px] font-medium">Ajouter au groupe</span>
        </button>
        {(groups ?? []).map((g) => (
          <button key={g.id} onClick={() => setCurrentConversationId(g.id)}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--sat-hover)] transition"
            style={{ borderTop: '1px solid var(--sat-border)' }}>
            <GroupAvatar conv={g} />
            <span className="flex-1 min-w-0">
              <span className="block text-[14px] font-medium truncate">{g.name || 'Groupe'}</span>
              <span className="block text-[11.5px] truncate" style={{ color: 'var(--sat-faint)' }}>
                {g.participants.filter((p) => p.user.id !== currentUserId).map((p) => p.user.nickname || 'Membre').join(', ')}
              </span>
            </span>
            <ChevronRight size={16} style={{ color: 'var(--sat-faint)' }} />
          </button>
        ))}
      </Card>

      {dialog === 'add' && (
        <AddToGroupDialog contactId={contact.id} contactName={firstName} currentUserId={currentUserId}
          onClose={() => setDialog(null)} />
      )}
      {dialog === 'create' && (
        <CreateGroupModal friends={friends.length ? friends : [contact]} initialSelected={[contact.id]}
          onClose={() => setDialog(null)}
          onCreated={async (id) => {
            setDialog(null);
            const convs = await api.get('/conversations').catch(() => null);
            if (convs) setConversations(convs.data);
            setCurrentConversationId(id);
          }} />
      )}
    </div>
  );
}

/** Partager, favoris, listes, export et effacement (bas de la fiche contact). */
export function ContactActionsCard({ conv, contact, contactName, currentUserId }: {
  conv: Conversation; contact: Contact; contactName: string; currentUserId: string;
}) {
  const [dialog, setDialog] = useState<'share' | 'list' | 'clear' | null>(null);
  const favorite = !!conv.mySettings?.favoriteAt;

  return (
    <>
      <Card>
        <Row icon={<Share2 size={18} />} label="Partager le contact" accent onClick={() => setDialog('share')} />
        <Row icon={favorite ? <HeartOff size={18} /> : <Heart size={18} />} accent
          label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          onClick={() => void updateConversationSettings(conv, { favorite: !favorite })} />
        <Row icon={<ListPlus size={18} />} label="Ajouter à une liste" accent onClick={() => setDialog('list')} />
        <Row icon={<Download size={18} />} label="Exporter la discussion" accent onClick={() => void exportConversation(conv.id, contactName)} />
        <Row icon={<Eraser size={18} />} label="Effacer la discussion" danger onClick={() => setDialog('clear')} last />
      </Card>

      {dialog === 'share' && (
        <SendProfileModal meId={currentUserId} contact={{ id: contact.id, name: contactName }} onClose={() => setDialog(null)} />
      )}
      {dialog === 'list' && <ListPickerDialog conversationId={conv.id} title={contactName} onClose={() => setDialog(null)} />}
      {dialog === 'clear' && (
        <ConfirmDialog title="Effacer la discussion ?" danger confirmLabel="Effacer la discussion"
          text={`Les messages disparaissent de ton côté seulement : ${contactName} garde toute la discussion. Tes messages importants restent dans leur liste.`}
          onConfirm={() => clearConversation(conv.id)} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
