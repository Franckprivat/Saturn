'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, Lock, Plus } from 'lucide-react';
import { useChatExtrasStore } from '@/store/chatExtrasStore';
import { LockCodeDialog, NewListDialog } from './ChatDialogs';
import { isMuted, useChatStore, type ChatUser, type Conversation } from '@/store/chatStore';
import { ConversationMenu } from './ConversationMenu';
import { useDraftStore } from '@/store/draftStore';
import { api } from '@/lib/api';
import { mediaUrl } from '@/lib/media';
import { Avatar } from '@/components/ui/Avatar';
import { ListSkeleton } from '@/components/ui/Skeletons';
import { ArchiveIcon, BellOffIcon, CheckIcon, MoreVerticalIcon, NewChatIcon, PinIcon } from '@/components/ui/Icons';
import { toast } from '@/components/ui/Toast';
import { apiErrorMessage } from '@/lib/errors';
import { cx } from './utils';

interface Props {
  conversations: Conversation[];
  unreadCounts: Record<string, number>;
  currentConversationId: string | null;
  currentUserId?: string;
  loadingConvs: boolean;
  friends: ChatUser[];
  getOtherUser: (conv: Conversation) => ChatUser | null;
  getTitle: (conv: Conversation) => string;
  isOnline: (userId: string) => boolean;
  onSelect: (conversationId: string) => void;
  className?: string;
}

// Colonne de gauche : liste des conversations + création rapide d'un groupe
export function ConversationList({
  conversations, unreadCounts, currentConversationId, currentUserId, loadingConvs,
  friends, getOtherUser, getTitle, isOnline, onSelect, className,
}: Props) {
  const { setConversations, setCurrentConversationId } = useChatStore();
  const drafts = useDraftStore((s) => s.drafts);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [lockedOpen, setShowLocked] = useState(false);
  const [lockDialog, setLockDialog] = useState(false);
  const [newList, setNewList] = useState(false);
  /** Filtre actif : toutes, non lues, favoris, groupes, ou une liste (`list:<id>`). */
  const [filter, setFilter] = useState<string>('all');
  const { lists, listsLoaded, loadLists, deleteList, unlocked, relock } = useChatExtrasStore();
  // Reverrouillé ailleurs (ou rechargé) : on revient à la liste normale
  const showLocked = lockedOpen && unlocked;
  useEffect(() => { if (!listsLoaded) loadLists().catch(() => {}); }, [listsLoaded, loadLists]);
  // Une liste supprimée ailleurs ne reste pas sélectionnée
  const activeList = filter.startsWith('list:') ? lists.find((l) => `list:${l.id}` === filter) : undefined;
  const currentFilter = filter.startsWith('list:') && !activeList ? 'all' : filter;

  // Verrouillées à part, épinglées en haut, archivées à part (comme WhatsApp)
  const locked = conversations.filter((c) => c.mySettings?.lockedAt);
  const unlockedConvs = conversations.filter((c) => !c.mySettings?.lockedAt);
  const archived = unlockedConvs.filter((c) => c.mySettings?.archivedAt);
  const active = unlockedConvs.filter((c) => !c.mySettings?.archivedAt);
  const pinned = active
    .filter((c) => c.mySettings?.pinnedAt)
    .sort((a, b) => (b.mySettings!.pinnedAt! > a.mySettings!.pinnedAt! ? 1 : -1));
  const ordered = [...pinned, ...active.filter((c) => !c.mySettings?.pinnedAt)];
  const matches = (c: Conversation) => {
    if (currentFilter === 'unread') return (unreadCounts[c.id] ?? 0) > 0;
    if (currentFilter === 'favorites') return !!c.mySettings?.favoriteAt;
    if (currentFilter === 'groups') return c.type === 'GROUP';
    if (activeList) return activeList.conversationIds.includes(c.id);
    return true;
  };
  const shown = showLocked ? locked : showArchived ? archived : ordered.filter(matches);
  const archivedUnread = archived.reduce((n, c) => n + (unreadCounts[c.id] ?? 0), 0);
  const filters: { key: string; label: string }[] = [
    { key: 'all', label: 'Toutes' },
    { key: 'unread', label: 'Non lues' },
    { key: 'favorites', label: 'Favoris' },
    { key: 'groups', label: 'Groupes' },
    ...lists.map((l) => ({ key: `list:${l.id}`, label: l.name })),
  ];
  const emptyFilterText = currentFilter === 'unread' ? 'Tout est lu. Bravo !'
    : currentFilter === 'favorites' ? 'Aucune discussion favorite. Ajoute-en depuis le menu ⋮ ou la fiche d’un contact.'
      : currentFilter === 'groups' ? 'Aucun groupe pour le moment.'
        : 'Cette liste est vide. Ajoute des discussions depuis la fiche d’un contact.';
  const openLocked = () => (unlocked ? setShowLocked(true) : setLockDialog(true));
  const [sidebarGroupOpen, setSidebarGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  const handleCreateGroup = async () => {
    if (!groupName.trim() || selectedFriends.length === 0) return;
    setCreatingGroup(true);
    try {
      const res = await api.post('/conversations/group', { name: groupName.trim(), memberIds: selectedFriends });
      const convs = await api.get('/conversations');
      setConversations(convs.data);
      setCurrentConversationId(res.data.id);
      onSelect(res.data.id);
      setSidebarGroupOpen(false);
      setGroupName('');
      setSelectedFriends([]);
    } catch (err) {
      toast(apiErrorMessage(err, 'Création du groupe impossible'), 'error');
    } finally { setCreatingGroup(false); }
  };
  const toggleFriend = (id: string) =>
    setSelectedFriends((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);

  return (
    <aside className={cx('flex-col flex-shrink-0 w-full md:w-60', className ?? 'flex')} style={{ background: 'var(--sat-panel)', borderRight: '1px solid var(--sat-border)' }}>
    {/* Header liste */}
    <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid var(--sat-border)' }}>
      <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--sat-muted)' }}>
        Messages
      </span>
      <button
        onClick={() => setSidebarGroupOpen((v) => !v)}
        title="Nouveau groupe"
        className="w-8 h-8 md:w-6 md:h-6 -mr-1.5 md:-mr-1 flex items-center justify-center rounded transition"
        style={{ color: sidebarGroupOpen ? 'var(--sat-text)' : 'var(--sat-muted)' }}
        onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--sat-text)')}
        onMouseLeave={(e) => { if (!sidebarGroupOpen) e.currentTarget.style.color = 'var(--sat-muted)'; }}
      >
        <NewChatIcon size={16} />
      </button>
    </div>

    {/* Form nouveau groupe */}
    {sidebarGroupOpen && (
      <div className="p-3 space-y-2" style={{ borderBottom: '1px solid var(--sat-border)', background: 'var(--sat-void)' }}>
        <p className="text-[10px] uppercase tracking-widest font-bold" style={{ color: 'var(--sat-muted)' }}>Nouveau groupe</p>
        <input type="text" value={groupName} onChange={(e) => setGroupName(e.target.value)}
          placeholder="Nom du groupe..."
          className="w-full rounded-md px-2.5 py-1.5 text-xs focus:outline-none"
          style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }} />
        <div className="flex flex-col gap-0.5 max-h-32 overflow-y-auto">
          {friends.map((f) => (
            <button key={f.id} onClick={() => toggleFriend(f.id)}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-xs transition"
              style={{ background: selectedFriends.includes(f.id) ? 'rgba(160,22,217,0.2)' : 'transparent', color: selectedFriends.includes(f.id) ? 'var(--sat-text)' : 'var(--sat-muted)' }}>
              <div className="w-3.5 h-3.5 rounded-sm border flex items-center justify-center flex-shrink-0 transition"
                style={{ borderColor: selectedFriends.includes(f.id) ? 'var(--sat-accent)' : 'var(--sat-faint)', background: selectedFriends.includes(f.id) ? 'var(--sat-accent)' : 'transparent' }}>
                {selectedFriends.includes(f.id) && <CheckIcon size={9} strokeWidth={3.5} style={{ color: '#fff' }} />}
              </div>
              <Avatar user={f} size="xs" />
              <span className="truncate">{f.nickname || f.email}</span>
            </button>
          ))}
        </div>
        <button onClick={handleCreateGroup} disabled={creatingGroup || !groupName.trim() || selectedFriends.length === 0}
          className="w-full py-1.5 rounded-md text-[11px] font-bold transition disabled:opacity-30"
          style={{ background: 'var(--sat-accent)', color: '#fff' }}>
          {creatingGroup ? 'Création...' : `Créer le groupe (${selectedFriends.length})`}
        </button>
      </div>
    )}

    {/* Filtres : toutes, non lues, favoris, groupes et listes personnelles */}
    {!showArchived && !showLocked && conversations.length > 0 && (
      <div className="flex items-center gap-1.5 px-3 py-2 overflow-x-auto flex-shrink-0"
        role="tablist" aria-label="Filtrer les discussions" style={{ scrollbarWidth: 'none' }}>
        {filters.map((f) => {
          const on = currentFilter === f.key;
          return (
            <button key={f.key} role="tab" aria-selected={on} onClick={() => setFilter(f.key)}
              className="px-3 py-1 rounded-full text-[12px] font-semibold whitespace-nowrap transition flex-shrink-0"
              style={{
                background: on ? 'color-mix(in srgb, var(--sat-accent) 16%, transparent)' : 'var(--sat-hover)',
                color: on ? 'var(--sat-accent-on-tint)' : 'var(--sat-muted)',
              }}>
              {f.label}
            </button>
          );
        })}
        <button onClick={() => setNewList(true)} aria-label="Nouvelle liste" title="Nouvelle liste"
          className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition hover:text-[var(--sat-text)]"
          style={{ background: 'var(--sat-hover)', color: 'var(--sat-muted)' }}>
          <Plus size={14} strokeWidth={2.5} />
        </button>
      </div>
    )}

    {/* Liste des convs */}
    <div className="flex-1 overflow-y-auto py-2 px-2">
      {loadingConvs && (
        <ListSkeleton rows={6} />
      )}
      {!loadingConvs && conversations.length === 0 && (
        <div className="px-3 py-8 text-center">
          <p className="text-xs" style={{ color: 'var(--sat-faint)' }}>Aucune conversation.<br/>Ajoute des amis pour commencer.</p>
        </div>
      )}
      {showLocked ? (
        <div className="flex items-center gap-1 mb-1">
          <button onClick={() => setShowLocked(false)}
            className="flex-1 flex items-center gap-1.5 px-2 py-2 rounded-md text-[13px] font-bold transition hover:bg-[var(--sat-hover)]"
            style={{ color: 'var(--sat-text)' }}>
            <ChevronLeft size={16} /> Verrouillées
          </button>
          <button onClick={() => { relock(); setShowLocked(false); }} title="Reverrouiller"
            className="px-2.5 py-1.5 rounded-md text-[11px] font-bold transition hover:bg-[var(--sat-hover)]"
            style={{ color: 'var(--sat-accent)' }}>
            Reverrouiller
          </button>
        </div>
      ) : !showArchived && locked.length > 0 && currentFilter === 'all' && (
        <button onClick={openLocked}
          className="w-full flex items-center gap-3 md:gap-2.5 px-2 py-2 mb-0.5 rounded-md text-[13px] font-semibold transition hover:bg-[var(--sat-hover)]"
          style={{ color: 'var(--sat-muted)' }}>
          <span className="w-11 md:w-8 flex justify-center"><Lock size={16} /></span>
          <span className="flex-1 text-left">Discussions verrouillées</span>
          <span className="text-[11px]" style={{ color: 'var(--sat-faint)' }}>{locked.length}</span>
        </button>
      )}
      {!showLocked && activeList && (
        <div className="flex items-center justify-between px-2 pb-1.5 text-[11px]" style={{ color: 'var(--sat-faint)' }}>
          <span className="truncate">Liste « {activeList.name} »</span>
          <button onClick={() => { void deleteList(activeList.id).then(() => setFilter('all')).catch(() => toast('Suppression impossible', 'error')); }}
            className="font-semibold hover:underline flex-shrink-0 ml-2" style={{ color: 'var(--sat-muted)' }}>
            Supprimer la liste
          </button>
        </div>
      )}
      {!showLocked && !showArchived && !loadingConvs && conversations.length > 0 && shown.length === 0 && currentFilter !== 'all' && (
        <p className="px-4 py-8 text-center text-xs leading-relaxed" style={{ color: 'var(--sat-faint)' }}>{emptyFilterText}</p>
      )}
      {showLocked ? null : showArchived ? (
        <button onClick={() => setShowArchived(false)}
          className="w-full flex items-center gap-2 px-2 py-2 mb-1 rounded-md text-[13px] font-bold transition hover:bg-[var(--sat-hover)]"
          style={{ color: 'var(--sat-text)' }}>
          <span aria-hidden>←</span> Discussions archivées
        </button>
      ) : archived.length > 0 && currentFilter === 'all' && (
        <button onClick={() => setShowArchived(true)}
          className="w-full flex items-center gap-3 md:gap-2.5 px-2 py-2 mb-1 rounded-md text-[13px] font-semibold transition hover:bg-[var(--sat-hover)]"
          style={{ color: 'var(--sat-muted)' }}>
          <span className="w-11 md:w-8 flex justify-center"><ArchiveIcon size={17} /></span>
          <span className="flex-1 text-left">Archivées</span>
          <span className="text-[11px]" style={{ color: archivedUnread ? 'var(--sat-accent)' : 'var(--sat-faint)' }}>
            {archivedUnread || archived.length}
          </span>
        </button>
      )}
      {shown.map((conv) => {
        const unread = unreadCounts[conv.id] ?? 0;
        const muted = isMuted(conv.mySettings);
        const isPinned = !!conv.mySettings?.pinnedAt && !conv.mySettings?.archivedAt;
        const isActive = conv.id === currentConversationId;
        const otherUser = getOtherUser(conv);
        const lastMsg = conv.messages?.[0];
        const title = getTitle(conv);
        const online = otherUser ? isOnline(otherUser.id) : false;
        const filePreview = lastMsg?.fileUrl
          ? (lastMsg.fileType?.startsWith('audio/') ? 'Message vocal' : lastMsg.fileType?.startsWith('image/') ? 'Photo' : `${lastMsg.fileName || 'Fichier'}`)
          : null;
        const draft = !isActive ? drafts[conv.id] : undefined;
        const text = lastMsg?.type === 'POLL' ? `Sondage : ${lastMsg.content}` : lastMsg?.content;
        const preview = lastMsg
          ? (filePreview ?? (lastMsg.sender.id === currentUserId ? `Vous : ${text}` : text))
          : '';

        return (
          <div key={conv.id} className="relative group/conv"
            onContextMenu={(e) => { e.preventDefault(); setMenuFor(conv.id); }}>
          <button onClick={() => onSelect(conv.id)}
            className="w-full text-left flex items-center gap-3 px-2.5 py-3 md:py-2 rounded-lg transition-colors duration-150 mb-1"
            style={{ background: isActive ? 'var(--sat-active)' : 'transparent', color: isActive ? 'var(--sat-text)' : unread > 0 ? 'var(--sat-text)' : 'var(--sat-muted)' }}
            onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLButtonElement).style.background = 'var(--sat-hover)'; (e.currentTarget as HTMLButtonElement).style.color = 'var(--sat-text)'; }}
            onMouseLeave={(e) => { if (!isActive) { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; (e.currentTarget as HTMLButtonElement).style.color = unread > 0 ? 'var(--sat-text)' : 'var(--sat-muted)'; } }}
          >
            {/* Avatar */}
            <div className="relative flex-shrink-0">
              {conv.type === 'GROUP'
                ? <div className="w-12 h-12 md:w-9 md:h-9 rounded-full flex items-center justify-center text-xs font-bold overflow-hidden flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))' }}>
                    {conv.image ? <img src={mediaUrl(conv.image)} loading="lazy" className="w-full h-full object-cover" alt="" /> : title.charAt(0).toUpperCase()}
                  </div>
                : <Avatar user={otherUser || {}} size="xs" className="w-12 h-12 md:w-9 md:h-9 flex-shrink-0" />}
              {/* Status dot */}
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full"
                style={{
                  background: conv.type === 'GROUP' ? 'transparent' : online ? 'var(--sat-online)' : 'var(--sat-offline)',
                  border: '2px solid var(--sat-panel)',
                  display: conv.type === 'GROUP' ? 'none' : 'block',
                }} />
            </div>

            {/* Texte */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className={cx('text-[15px] md:text-[13.5px] truncate', unread > 0 ? 'font-bold' : 'font-medium')}>{title}</span>
                <span className="flex items-center gap-1.5 flex-shrink-0 md:group-hover/conv:opacity-0 transition-opacity">
                  {muted && <span title="En sourdine" style={{ color: 'var(--sat-faint)' }}><BellOffIcon size={13} /></span>}
                  {isPinned && <span title="Épinglée" style={{ color: 'var(--sat-faint)' }}><PinIcon size={13} /></span>}
                  {unread > 0 && (
                    <span className="min-w-[18px] h-[18px] rounded-full text-[9px] font-black flex items-center justify-center text-white px-1"
                      // En sourdine : pastille grise, comme WhatsApp
                      style={{ background: muted ? 'var(--sat-faint)' : 'var(--sat-dnd)' }}>
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </span>
              </div>
              {draft ? (
                <p className="text-[13px] md:text-[12px] mt-0.5 truncate pr-9 md:pr-0" style={{ color: 'var(--sat-muted)' }}>
                  <span className="font-semibold" style={{ color: 'var(--sat-dnd)' }}>Brouillon :</span> {draft}
                </p>
              ) : preview && (
                <p className="text-[13px] md:text-[12px] mt-0.5 truncate pr-9 md:pr-0" style={{ color: 'var(--sat-faint)' }}>{preview}</p>
              )}
            </div>
          </button>
          {/* Bouton « ⋮ » (au survol sur ordinateur) : épingler, sourdine, archiver */}
          <button onClick={(e) => { e.stopPropagation(); setMenuFor((id) => (id === conv.id ? null : conv.id)); }}
            aria-label={`Options de la discussion ${title}`} title="Options"
            className={cx('absolute right-1.5 bottom-2.5 md:bottom-auto md:top-2 w-8 h-8 rounded-full flex items-center justify-center transition',
              menuFor === conv.id ? 'opacity-100' : 'opacity-70 md:opacity-0 md:group-hover/conv:opacity-100 focus:opacity-100')}
            style={{ color: 'var(--sat-muted)', background: 'var(--sat-panel)' }}>
            <MoreVerticalIcon size={16} />
          </button>
          {menuFor === conv.id && (
            <ConversationMenu conv={conv} onClose={() => setMenuFor(null)} style={{ right: 4, top: 38 }} />
          )}
          </div>
        );
      })}
    </div>

    {lockDialog && (
      <LockCodeDialog mode="verify" onClose={() => setLockDialog(false)}
        onDone={() => { setLockDialog(false); setShowLocked(true); }} />
    )}
    {newList && <NewListDialog onClose={() => setNewList(false)} onCreated={(id) => setFilter(`list:${id}`)} />}
    </aside>
  );
}
