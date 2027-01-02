'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { CardsSkeleton } from '@/components/ui/Skeletons';
import { Check, ChevronRight, LogIn, Plus, Search, Ticket, X } from 'lucide-react';
import { CreateCommunityModal } from '@/components/communities/CreateCommunityModal';
import { CommunityAvatar, Group, GroupTitle, PillButton, PromptDialog, cn } from '@/components/communities/CommunityUI';
import { useCommunityStore, ROLE_LABELS } from '@/store/communityStore';
import { toast } from '@/components/ui/Toast';
import { apiErrorMessage } from '@/lib/errors';

interface ReceivedInvite {
  id: string;
  message?: string | null;
  inviter?: { nickname?: string | null; email?: string | null } | null;
  community: {
    name: string;
    image?: string | null;
    _count?: { members: number };
  };
}

export default function CommunitiesHomePage() {
  const router = useRouter();
  const { communities, setCommunities } = useCommunityStore();
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  // Invitations directes reçues (Accepter / Refuser)
  const [invites, setInvites] = useState<ReceivedInvite[]>([]);
  const [respondingId, setRespondingId] = useState<string | null>(null);

  // Rejoindre avec un lien ou un code d'invitation
  const [showJoin, setShowJoin] = useState(false);
  // Filtre de la liste (affiché à partir de quelques communautés)
  const [query, setQuery] = useState('');

  const loadInvites = () => {
    api.get('/community-invitations/me').then((r) => setInvites(r.data))
      .catch((err) => toast(apiErrorMessage(err, 'Chargement des invitations impossible'), 'error'));
  };

  useEffect(() => {
    api.get('/communities')
      .then((res) => setCommunities(res.data))
      .catch((err) => toast(apiErrorMessage(err, 'Chargement des communautés impossible'), 'error'))
      .finally(() => setLoading(false));
    loadInvites();
  }, []);

  const respondInvite = async (inviteId: string, accept: boolean) => {
    setRespondingId(inviteId);
    try {
      const res = await api.post(`/community-invitations/${inviteId}/${accept ? 'accept' : 'decline'}`);
      setInvites((prev) => prev.filter((i) => i.id !== inviteId));
      if (accept && res.data.communityId) router.push(`/communities/${res.data.communityId}`);
    } catch { loadInvites(); }
    finally { setRespondingId(null); }
  };

  /** Accepte un lien complet (…/communities/join/abc) ou le code seul, et ouvre l'aperçu. */
  const joinWithCode = (input: string) => {
    const match = input.match(/join\/([^/?#\s]+)/);
    const token = match ? match[1] : input.split(/[/?#]/).filter(Boolean).pop() || '';
    if (token) router.push(`/communities/join/${encodeURIComponent(token)}`);
  };

  const q = query.trim().toLowerCase();
  const visible = q
    ? communities.filter((c) => c.name.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q))
    : communities;

  return (
    <div className="flex-1 overflow-y-auto" style={{ background: 'var(--sat-main)', color: 'var(--sat-text)' }}>
      <div className="max-w-2xl mx-auto px-4 md:px-6 py-6 md:py-10">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6 md:mb-8">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold">Communautés</h1>
            <p className="text-sm mt-1 text-[var(--sat-muted)]">Tes espaces pour discuter à plusieurs, par salons.</p>
          </div>
          <div className="flex gap-2">
            <PillButton icon={LogIn} label="Rejoindre" onClick={() => setShowJoin(true)} />
            <PillButton icon={Plus} label="Créer" primary onClick={() => setShowCreate(true)} />
          </div>
        </div>

        {/* ── Invitations reçues ── */}
        {invites.length > 0 && (
          <section className="mb-8">
            <GroupTitle>Invitations · {invites.length}</GroupTitle>
            <Group>
              {invites.map((inv) => {
                const members = inv.community._count?.members;
                return (
                  <div key={inv.id} className="group/row flex items-center gap-4 pl-5">
                    <CommunityAvatar name={inv.community.name} image={inv.community.image} size={44} />
                    <div className="flex-1 min-w-0 flex items-center gap-3 py-3.5 pr-4 border-b border-[var(--sat-border)] group-last/row:border-transparent">
                      <div className="flex-1 min-w-0">
                        <p className="text-[15px] font-semibold truncate">{inv.community.name}</p>
                        <p className="text-xs truncate text-[var(--sat-muted)]">
                          {(inv.inviter?.nickname || inv.inviter?.email?.split('@')[0] || 'Quelqu\'un')} t&apos;invite
                          {members !== undefined && ` · ${members} membre${members > 1 ? 's' : ''}`}
                          {inv.message ? ` · « ${inv.message} »` : ''}
                        </p>
                      </div>
                      <button onClick={() => respondInvite(inv.id, false)} disabled={respondingId === inv.id}
                        aria-label="Refuser l'invitation" title="Refuser"
                        className="w-9 h-9 rounded-full flex items-center justify-center transition disabled:opacity-50 bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-[var(--sat-muted)]">
                        <X size={17} />
                      </button>
                      <button onClick={() => respondInvite(inv.id, true)} disabled={respondingId === inv.id}
                        className="h-9 px-4 rounded-full flex items-center gap-1.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50 bg-[var(--sat-accent)]">
                        <Check size={16} strokeWidth={2.4} /> Rejoindre
                      </button>
                    </div>
                  </div>
                );
              })}
            </Group>
          </section>
        )}

        {loading ? (
          <CardsSkeleton />
        ) : communities.length === 0 ? (
          <div className="text-center py-16 px-6 rounded-3xl border border-dashed border-[var(--sat-border-2)]">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl flex items-center justify-center bg-[var(--sat-hover)] text-[var(--sat-accent)]">
              <Ticket size={26} />
            </div>
            <p className="text-lg font-bold">Aucune communauté pour l&apos;instant</p>
            <p className="text-sm mt-1 mb-6 text-[var(--sat-muted)]">Crée la tienne, ou rejoins-en une avec un lien d&apos;invitation.</p>
            <div className="flex justify-center gap-2">
              <PillButton icon={LogIn} label="Rejoindre" onClick={() => setShowJoin(true)} />
              <PillButton icon={Plus} label="Créer" primary onClick={() => setShowCreate(true)} />
            </div>
          </div>
        ) : (
          <section>
            {communities.length > 5 && (
              <label className="flex items-center gap-2.5 mb-4 px-4 py-2.5 rounded-full bg-[var(--sat-hover)] focus-within:ring-2 focus-within:ring-[var(--sat-accent-glow)]">
                <Search size={17} className="text-[var(--sat-faint)]" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher une communauté"
                  className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none placeholder:text-[var(--sat-faint)]" />
              </label>
            )}
            <GroupTitle>Mes communautés · {communities.length}</GroupTitle>
            <Group>
              {visible.map((c) => (
                <button key={c.id} onClick={() => router.push(`/communities/${c.id}`)}
                  className="group/row w-full flex items-center gap-4 pl-5 text-left transition hover:bg-[var(--sat-hover)]">
                  <CommunityAvatar name={c.name} image={c.image} size={52} />
                  <span className="flex-1 min-w-0 flex items-center gap-3 py-4 pr-4 border-b border-[var(--sat-border)] group-last/row:border-transparent">
                    <span className="flex-1 min-w-0">
                      <span className="block text-[15px] font-semibold truncate">{c.name}</span>
                      {c.description && <span className="block text-sm truncate text-[var(--sat-muted)]">{c.description}</span>}
                      <span className="block text-xs mt-0.5 text-[var(--sat-faint)]">
                        {c.memberCount} membre{c.memberCount > 1 ? 's' : ''}
                        {c.myRole !== 'MEMBER' && <> · <span className={cn('font-semibold', 'text-[var(--sat-accent)]')}>{ROLE_LABELS[c.myRole]}</span></>}
                      </span>
                    </span>
                    <ChevronRight size={18} className="text-[var(--sat-faint)] flex-shrink-0" />
                  </span>
                </button>
              ))}
              {visible.length === 0 && (
                <p className="px-5 py-6 text-sm text-center text-[var(--sat-muted)]">Aucune communauté ne correspond à « {query} ».</p>
              )}
            </Group>
          </section>
        )}
      </div>

      {showCreate && (
        <CreateCommunityModal
          onClose={() => setShowCreate(false)}
          onCreated={(id) => { setShowCreate(false); router.push(`/communities/${id}`); }}
        />
      )}
      {showJoin && (
        <PromptDialog
          title="Rejoindre une communauté"
          label="Lien ou code d'invitation"
          placeholder="Code (ex. 4K9P-QX2M) ou lien"
          confirmLabel="Continuer"
          maxLength={300}
          onClose={() => setShowJoin(false)}
          onSubmit={(v) => { setShowJoin(false); joinWithCode(v); }}
        />
      )}
    </div>
  );
}
