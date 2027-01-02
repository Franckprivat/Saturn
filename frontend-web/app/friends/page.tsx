'use client';

import { useEffect, useState } from 'react';
import { getSession } from '@/lib/auth-client';
import { api } from '@/lib/api';
import { useRouter } from 'next/navigation';
import { Avatar } from '@/components/ui/Avatar';
import { ListSkeleton } from '@/components/ui/Skeletons';
import { useBadgeStore } from '@/store/badgeStore';
import { usePresenceStore, formatLastSeen } from '@/store/presenceStore';
import { apiErrorMessage } from '@/lib/errors';

type FriendUser = { id: string; nickname: string; image?: string | null; avatarColor?: string | null; bio?: string | null; lastSeenAt?: string | null };
type FriendRequest = {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'BLOCKED';
  requester: FriendUser;
  addressee: FriendUser;
};
type Tab = 'friends' | 'requests' | 'discover';
type Suggestion = {
  user: FriendUser;
  mutualFriends: { count: number; preview: FriendUser[] };
  sharedCommunities: { count: number; names: string[] };
  sharedGroups: { count: number };
};

/** Pourquoi cette personne est proposée : deux raisons au plus, la plus forte d'abord. */
function suggestionReason(s: Suggestion) {
  const parts: string[] = [];
  const m = s.mutualFriends;
  if (m.count === 1) parts.push(`Ami en commun : ${m.preview[0]?.nickname ?? '1 personne'}`);
  else if (m.count > 1) parts.push(`${m.count} amis en commun`);
  if (s.sharedGroups.count > 0) parts.push(`${s.sharedGroups.count} groupe${s.sharedGroups.count > 1 ? 's' : ''} en commun`);
  const c = s.sharedCommunities;
  if (c.count === 1) parts.push(`Membre de ${c.names[0]}`);
  else if (c.count > 1) parts.push(`${c.count} communautés en commun`);
  return parts.slice(0, 2).join(' · ');
}

/** Avatars superposés des amis en commun. */
function MutualAvatars({ users }: { users: FriendUser[] }) {
  if (!users.length) return null;
  return (
    <div className="flex -space-x-1.5 flex-shrink-0">
      {users.map((u) => (
        <span key={u.id} className="rounded-full" style={{ boxShadow: '0 0 0 2px var(--sat-surface)' }}>
          <Avatar user={u} size="xs" ring="none" className="w-[18px] h-[18px] rounded-full text-[8px]" />
        </span>
      ))}
    </div>
  );
}

function UserCard({ user, right, sub, subColor, online, subPrefix }: {
  user: FriendUser; right: React.ReactNode; sub?: string; subColor?: string; online?: boolean; subPrefix?: React.ReactNode;
}) {
  return (
    <div
      className="flex items-center justify-between gap-2 rounded-xl px-3 md:px-4 py-3 transition"
      style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border)' }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--sat-hover)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--sat-surface)')}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="relative flex-shrink-0">
          <Avatar user={user} size="md" className="w-11 h-11 rounded-2xl" />
          {online !== undefined && (
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full"
              style={{
                background: online ? 'var(--sat-online)' : 'var(--sat-offline)',
                border: '2px solid var(--sat-surface)',
              }} />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold truncate" style={{ color: 'var(--sat-text)' }}>{user.nickname || '—'}</p>
          {sub
            ? (
              <div className="flex items-center gap-1.5 min-w-0 mt-0.5">
                {subPrefix}
                <p className="text-xs truncate" style={{ color: subColor ?? 'var(--sat-muted)' }}>{sub}</p>
              </div>
            )
            : user.bio && <p className="text-xs truncate max-w-[180px]" style={{ color: 'var(--sat-muted)' }}>{user.bio}</p>
          }
        </div>
      </div>
      <div className="flex-shrink-0">{right}</div>
    </div>
  );
}

export default function FriendsPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<{ id: string } | null>(null);
  const [tab, setTab] = useState<Tab>('friends');
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<FriendUser[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set());
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [error, setError] = useState('');

  // Présence temps réel (pastille + « Vu à… »)
  const onlineIds = usePresenceStore((s) => s.onlineUserIds);
  const lastSeenById = usePresenceStore((s) => s.lastSeenById);
  const presenceOf = (f: FriendUser) => {
    const online = onlineIds.has(f.id);
    return {
      online,
      label: online ? 'En ligne' : formatLastSeen(lastSeenById[f.id] ?? f.lastSeenAt) ?? 'Hors ligne',
      color: online ? 'var(--sat-online)' : 'var(--sat-muted)',
    };
  };

  useEffect(() => {
    getSession().then(({ data }) => { if (data?.user) setCurrentUser(data.user); }).catch(() => {});
    fetchFriends();
    fetchRequests();
    fetchSuggestions();
  }, []);

  const fetchSuggestions = async () => {
    setLoadingSuggestions(true);
    try { const res = await api.get('/friends/suggestions'); setSuggestions(res.data); }
    catch { /* les suggestions sont un bonus : pas d'erreur affichée */ }
    finally { setLoadingSuggestions(false); }
  };

  const handleDismissSuggestion = async (userId: string) => {
    setSuggestions((prev) => prev.filter((s) => s.user.id !== userId));
    try { await api.post(`/friends/suggestions/${userId}/dismiss`); }
    catch (err) { setError(apiErrorMessage(err, 'Erreur')); }
  };

  const fetchFriends = async () => {
    setLoadingFriends(true);
    try { const res = await api.get('/friends'); setFriends(res.data); }
    catch (err) { setError(apiErrorMessage(err, 'Erreur')); }
    finally { setLoadingFriends(false); }
  };

  const fetchRequests = async () => {
    setLoadingRequests(true);
    try { const res = await api.get('/friends/requests'); setRequests(res.data); }
    catch (err) { setError(apiErrorMessage(err, 'Erreur')); }
    finally { setLoadingRequests(false); }
    // Le badge de la sidebar suit le nombre de demandes en attente
    useBadgeStore.getState().refreshFriendRequests();
  };

  const handleSearch = async () => {
    if (!search.trim()) return setSearchResults([]);
    setLoadingSearch(true);
    try { const res = await api.get('/friends/search', { params: { q: search } }); setSearchResults(res.data); }
    catch (err) { setError(apiErrorMessage(err, 'Erreur')); }
    finally { setLoadingSearch(false); }
  };

  const handleSendRequest = async (userId: string) => {
    try {
      await api.post('/friends/requests', { addresseeId: userId });
      setSentRequests((prev) => new Set([...prev, userId]));
      await fetchRequests();
    } catch (err) { setError(apiErrorMessage(err, 'Erreur')); }
  };

  const handleRespond = async (id: string, accept: boolean) => {
    try {
      await api.post(`/friends/requests/${id}/${accept ? 'accept' : 'decline'}`);
      await fetchFriends();
      await fetchRequests();
    } catch (err) { setError(apiErrorMessage(err, 'Erreur')); }
  };

  const handleOpenDm = async (userId: string) => {
    try {
      const res = await api.post('/conversations/dm', { userId });
      router.push(`/chat?conversationId=${res.data.id}`);
    } catch (err) { setError(apiErrorMessage(err, 'Erreur')); }
  };

  const handleBlock = async (userId: string) => {
    if (!confirm('Bloquer cet utilisateur ? Il ne pourra plus t\'envoyer de messages ni de demandes d\'ami.')) return;
    try {
      await api.post(`/friends/block/${userId}`);
      setFriends((prev) => prev.filter((f) => f.id !== userId));
    } catch (err) { setError(apiErrorMessage(err, 'Erreur')); }
  };

  const handleRemoveFriend = async (userId: string) => {
    if (!confirm('Retirer cet ami ? Vous ne pourrez plus vous envoyer de messages privés.')) return;
    try {
      await api.delete(`/friends/${userId}`);
      setFriends((prev) => prev.filter((f) => f.id !== userId));
      await fetchRequests();
    } catch (err) { setError(apiErrorMessage(err, 'Erreur')); }
  };

  const isIncoming = (r: FriendRequest) => r.addressee.id === currentUser?.id;
  // L'onglet Demandes n'affiche que les demandes en attente
  const pendingRequests = requests.filter((r) => r.status === 'PENDING');
  const pendingCount = pendingRequests.filter((r) => isIncoming(r)).length;

  const alreadyLinked = (userId: string) =>
    sentRequests.has(userId) ||
    requests.some((r) =>
      (r.requester.id === currentUser?.id && r.addressee.id === userId) ||
      (r.addressee.id === currentUser?.id && r.requester.id === userId),
    );

  return (
    <div className="flex flex-col md:flex-row w-full h-full min-w-0" style={{ background: 'var(--sat-main)', color: 'var(--sat-text)' }}>

      {/* Sidebar (téléphone : barre d'onglets en haut) */}
      <aside className="w-full md:w-60 flex flex-col flex-shrink-0 border-b md:border-b-0 md:border-r" style={{ background: 'var(--sat-panel)', borderColor: 'var(--sat-border)' }}>
        <div className="px-4 h-12 flex items-center" style={{ borderBottom: '1px solid var(--sat-border)' }}>
          <h1 className="text-[15px] font-bold">Amis</h1>
        </div>
        <nav className="px-2 py-2 md:pb-0 md:pt-3 flex flex-row md:flex-col gap-1 md:gap-0.5 text-[13px] overflow-x-auto scrollbar-none">
          {([
            ['friends', 'Tous les amis'],
            ['requests', 'Demandes'],
            ['discover', 'Ajouter un ami'],
          ] as [Tab, string][]).map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)}
              className="md:w-full text-left px-3 py-2 rounded-md transition flex items-center justify-between gap-2 font-medium whitespace-nowrap flex-shrink-0"
              style={{
                background: tab === key ? 'var(--sat-active)' : 'transparent',
                color: tab === key ? 'var(--sat-text)' : 'var(--sat-muted)',
              }}
              onMouseEnter={(e) => { if (tab !== key) { e.currentTarget.style.background = 'var(--sat-hover)'; e.currentTarget.style.color = 'var(--sat-text)'; } }}
              onMouseLeave={(e) => { if (tab !== key) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--sat-muted)'; } }}>
              {label}
              {key === 'requests' && pendingCount > 0 && (
                <span className="inline-flex min-w-[18px] h-[18px] px-1 rounded-full text-[9px] font-black items-center justify-center text-white" style={{ background: 'var(--sat-dnd)' }}>{pendingCount}</span>
              )}
            </button>
          ))}
        </nav>
      </aside>

      {/* Contenu */}
      <section className="flex-1 flex flex-col overflow-hidden min-h-0">
        <div className="hidden md:flex px-6 h-12 flex-col justify-center" style={{ borderBottom: '1px solid var(--sat-border)' }}>
          <h2 className="text-[15px] font-bold leading-tight">
            {tab === 'friends' ? 'Tous les amis' : tab === 'requests' ? "Demandes d'amis" : 'Ajouter un ami'}
          </h2>
          <p className="text-[11px]" style={{ color: 'var(--sat-faint)' }}>
            {tab === 'friends' ? `${friends.length} ami${friends.length !== 1 ? 's' : ''}` :
             tab === 'requests' ? `${pendingCount} demande${pendingCount !== 1 ? 's' : ''} en attente` :
             'Recherche par pseudo, ou choisis parmi les suggestions'}
          </p>
        </div>

        {error && (
          <div className="mx-3 md:mx-6 mt-3 flex gap-2 bg-red-50 border border-red-200 text-[#B3261E] px-4 py-2.5 rounded-xl text-xs">
            {error}
          </div>
        )}

        <div className="flex-1 px-3 md:px-6 py-4 overflow-y-auto space-y-2 [&>*]:max-w-3xl">

          {/* ── Amis ── */}
          {tab === 'friends' && (
            <>
              {loadingFriends && <ListSkeleton rows={4} avatar="rounded-2xl" card />}
              {!loadingFriends && friends.length === 0 && (
                <div className="text-center py-16 space-y-2">
                  <svg className="mx-auto opacity-30" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--sat-muted)' }}>
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <p className="text-xs" style={{ color: 'var(--sat-muted)' }}>Aucun ami pour le moment.<br />Utilise &quot;Ajouter un ami&quot; pour en trouver.</p>
                </div>
              )}
              {friends.map((f) => (
                <UserCard key={f.id} user={f}
                  online={presenceOf(f).online}
                  sub={presenceOf(f).label}
                  subColor={presenceOf(f).color}
                  right={
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleOpenDm(f.id)}
                        className="px-3 py-1.5 rounded-xl bg-[#9D5A14] hover:bg-[#7A4410] text-white text-xs font-semibold transition">
                        Message
                      </button>
                      <button
                        onClick={() => handleRemoveFriend(f.id)}
                        title="Retirer l'ami"
                        className="w-8 h-8 rounded-xl flex items-center justify-center transition"
                        style={{ background: 'var(--sat-hover)', color: 'var(--sat-muted)' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(239,68,68,0.12)'; e.currentTarget.style.color = '#B3261E'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--sat-hover)'; e.currentTarget.style.color = 'var(--sat-muted)'; }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="18" y1="8" x2="23" y2="13" /><line x1="23" y1="8" x2="18" y2="13" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleBlock(f.id)}
                        title="Bloquer"
                        className="w-8 h-8 rounded-xl flex items-center justify-center transition"
                        style={{ background: 'rgba(239,68,68,0.08)', color: '#B3261E' }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(239,68,68,0.18)')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(239,68,68,0.08)')}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" /><line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                        </svg>
                      </button>
                    </div>
                  }
                />
              ))}
            </>
          )}

          {/* ── Demandes ── */}
          {tab === 'requests' && (
            <>
              {loadingRequests && <ListSkeleton rows={2} avatar="rounded-2xl" card />}
              {!loadingRequests && pendingRequests.length === 0 && (
                <div className="text-center py-16 space-y-2">
                  <svg className="mx-auto opacity-30" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--sat-muted)' }}>
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
                  </svg>
                  <p className="text-xs" style={{ color: 'var(--sat-muted)' }}>Aucune demande en attente.</p>
                </div>
              )}
              {pendingRequests.map((r) => {
                const incoming = isIncoming(r);
                const other = incoming ? r.requester : r.addressee;
                return (
                  <UserCard key={r.id} user={other}
                    sub={incoming ? 'Demande reçue' : 'Demande envoyée'}
                    right={
                      incoming ? (
                        <div className="flex gap-2">
                          <button onClick={() => handleRespond(r.id, true)}
                            className="px-3 py-1.5 rounded-xl bg-[var(--sat-accent)] hover:bg-[var(--sat-accent2)] text-white text-xs font-semibold transition">
                            Accepter
                          </button>
                          <button onClick={() => handleRespond(r.id, false)}
                            className="px-3 py-1.5 rounded-xl bg-[var(--sat-hover)] hover:bg-red-500/10 hover:text-[#B3261E] text-[var(--sat-muted)] text-xs font-semibold transition">
                            Refuser
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-[#94A3B8] italic">En attente...</span>
                      )
                    }
                  />
                );
              })}
            </>
          )}

          {/* ── Découvrir ── */}
          {tab === 'discover' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text" value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="Rechercher par pseudo..."
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-xl text-sm focus:outline-none transition"
                  style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }}
                />
                <button onClick={handleSearch}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold transition text-white"
                  style={{ background: 'var(--sat-accent)' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--sat-accent2)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--sat-accent)')}>
                  Rechercher
                </button>
              </div>

              {loadingSearch && <ListSkeleton rows={3} avatar="rounded-2xl" card />}
              {!loadingSearch && searchResults.length === 0 && search.trim() && (
                <div className="text-center py-10 space-y-2">
                  <svg className="mx-auto opacity-30" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--sat-muted)' }}>
                    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <p className="text-xs" style={{ color: 'var(--sat-muted)' }}>Aucun utilisateur trouvé pour « {search} »</p>
                </div>
              )}

              {/* Suggestions : visibles tant qu'aucune recherche n'est lancée */}
              {!search.trim() && (loadingSuggestions || suggestions.length > 0) && (
                <div className="space-y-2 pt-2">
                  <div>
                    <h3 className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--sat-faint)' }}>
                      Tu les connais peut-être
                    </h3>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--sat-faint)' }}>
                      D&apos;après tes amis, tes groupes et tes communautés.
                    </p>
                  </div>
                  {loadingSuggestions && <ListSkeleton rows={3} avatar="rounded-2xl" card />}
                  {suggestions.map((s) => (
                    <UserCard key={s.user.id} user={s.user}
                      sub={suggestionReason(s)}
                      subPrefix={<MutualAvatars users={s.mutualFriends.preview} />}
                      right={
                        <div className="flex items-center gap-2">
                          {alreadyLinked(s.user.id) ? (
                            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0F7A4E] text-xs font-semibold">
                              <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M1 6l4 4 6-7" />
                              </svg>
                              Invitation envoyée
                            </span>
                          ) : (
                            <>
                              <button onClick={() => handleSendRequest(s.user.id)}
                                className="px-3 py-1.5 rounded-xl bg-[#9D5A14] hover:bg-[#7A4410] text-white text-xs font-semibold transition">
                                Ajouter
                              </button>
                              <button
                                onClick={() => handleDismissSuggestion(s.user.id)}
                                title="Ne plus suggérer"
                                aria-label={`Ne plus suggérer ${s.user.nickname}`}
                                className="w-8 h-8 rounded-xl flex items-center justify-center transition"
                                style={{ background: 'var(--sat-hover)', color: 'var(--sat-muted)' }}
                                onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--sat-text)')}
                                onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--sat-muted)')}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                              </button>
                            </>
                          )}
                        </div>
                      }
                    />
                  ))}
                </div>
              )}

              {search.trim() && searchResults.map((u) => (
                <UserCard key={u.id} user={u}
                  right={
                    alreadyLinked(u.id) ? (
                      <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0F7A4E] text-xs font-semibold">
                        <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M1 6l4 4 6-7" />
                        </svg>
                        Invitation envoyée
                      </span>
                    ) : (
                      <button onClick={() => handleSendRequest(u.id)}
                        className="px-3 py-1.5 rounded-xl bg-[#9D5A14] hover:bg-[#7A4410] text-white text-xs font-semibold transition">
                        Ajouter
                      </button>
                    )
                  }
                />
              ))}
            </div>
          )}

        </div>
      </section>
    </div>
  );
}
