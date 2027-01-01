'use client';

import { useEffect, useRef, useState } from 'react';
import { useDraftStore } from '@/store/draftStore';
import { useRouter } from 'next/navigation';
import { authClient, getSession } from '@/lib/auth-client';
import { api } from '@/lib/api';
import { compressImage, mediaUrl } from '@/lib/media';
import { ProfilePhotoMenu } from '@/components/profile/ProfilePhotoMenu';
import { ShareProfilePanel } from '@/components/profile/ShareProfilePanel';
import { useThemeStore, THEMES, ACCENTS, type ThemeName, type AccentColor } from '@/store/themeStore';
import { PageLoader } from '@/components/Spinner';
import type { ChatUser } from '@/store/chatStore';
import { toast } from '@/components/Toast';
import { apiErrorMessage } from '@/lib/errors';
import { PushToggle } from '@/components/PushToggle';
import { WallpaperPicker } from '@/components/WallpaperPicker';
import { disablePush } from '@/lib/push';
import {
  Bell, Camera, ChevronLeft, ChevronRight, CircleUser, Laptop, Link2, LogOut, MessagesSquare, Palette, Pencil, QrCode, Smartphone, Users,
  type LucideIcon,
} from 'lucide-react';

// Rubriques de la page. « accueil » = la liste (vue principale sur téléphone).
type View = 'accueil' | 'modifier' | 'partager' | 'liens' | 'appareils' | 'notifications' | 'apparence' | 'groupe' | 'compte';

const VIEW_TITLES: Record<Exclude<View, 'accueil'>, string> = {
  modifier: 'Modifier le profil',
  partager: 'Partager mon profil',
  liens: 'Liens',
  appareils: 'Appareils connectés',
  notifications: 'Notifications',
  apparence: 'Apparence',
  groupe: 'Nouveau groupe',
  compte: 'Compte',
};

const AVATAR_COLORS = [
  'from-[#C17629] to-[#D48E45]',
  'from-[#2563EB] to-[#2563EB]',
  'from-[#0EA5E9] to-[#6366F1]',
  'from-[#10B981] to-[#0EA5E9]',
  'from-[#F59E0B] to-[#EF4444]',
  'from-[#EF4444] to-[#EC4899]',
  'from-[#8B5CF6] to-[#06B6D4]',
  'from-[#F97316] to-[#EAB308]',
];

const DICEBEAR_STYLES = [
  { key: 'adventurer', label: 'Aventurier' },
  { key: 'avataaars', label: 'Avataaars' },
  { key: 'big-smile', label: 'Sourire' },
  { key: 'bottts', label: 'Robots' },
  { key: 'croodles', label: 'Croodles' },
  { key: 'fun-emoji', label: 'Emoji' },
  { key: 'lorelei', label: 'Lorelei' },
  { key: 'micah', label: 'Micah' },
  { key: 'miniavs', label: 'Mini' },
  { key: 'notionists', label: 'Notion' },
  { key: 'open-peeps', label: 'Peeps' },
  { key: 'personas', label: 'Personas' },
  { key: 'pixel-art', label: 'Pixel' },
  { key: 'thumbs', label: 'Thumbs' },
  { key: 'big-ears', label: 'Big Ears' },
  { key: 'dylan', label: 'Dylan' },
];

function dicebearUrl(style: string, seed: string) {
  return `https://api.dicebear.com/9.x/${style}/svg?seed=${encodeURIComponent(seed)}&backgroundColor=transparent`;
}

function makeSeeds(count = 11) {
  return Array.from({ length: count }, () => Math.random().toString(36).slice(2, 10));
}

const SOCIAL_FIELDS = [
  { key: 'github', label: 'GitHub', placeholder: 'https://github.com/username' },
  { key: 'twitter', label: 'X / Twitter', placeholder: 'https://x.com/username' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/username' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/username' },
  { key: 'website', label: 'Site web', placeholder: 'https://monsite.com' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@channel' },
];

function classNames(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

// Classes réutilisables (thématisées)
const CARD = 'bg-[var(--sat-surface)] border border-[var(--sat-border)] rounded-3xl';
const LABEL = 'text-[10px] uppercase tracking-widest text-[var(--sat-muted)] font-semibold';
const FIELD = 'w-full bg-[var(--sat-hover)] border border-[var(--sat-border-2)] rounded-xl px-4 py-2.5 text-sm text-[var(--sat-text)] focus:outline-none focus:border-[var(--sat-accent)] transition placeholder-[var(--sat-faint)]';
const BTN_PRIMARY = 'w-full py-3 rounded-2xl bg-[var(--sat-accent)] hover:bg-[var(--sat-accent2)] text-white disabled:opacity-50 text-sm font-semibold transition';

// Une session better-auth = un navigateur ou un téléphone connecté au compte
interface DeviceSession {
  id: string;
  token: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  updatedAt: string | Date;
}

function describeDevice(ua?: string | null) {
  const s = ua || '';
  const mobile = /iphone|ipad|android|mobile|expo|okhttp|darwin/i.test(s);
  const os = /iphone|ipad/i.test(s) ? 'iPhone' : /android/i.test(s) ? 'Android' : /mac os/i.test(s) ? 'Mac'
    : /windows/i.test(s) ? 'Windows' : /linux/i.test(s) ? 'Linux' : null;
  const browser = /edg\//i.test(s) ? 'Edge' : /firefox/i.test(s) ? 'Firefox' : /chrome|crios/i.test(s) ? 'Chrome'
    : /safari/i.test(s) ? 'Safari' : /expo|okhttp|darwin/i.test(s) ? 'Appli Saturn' : null;
  const name = [browser, os].filter(Boolean).join(' sur ') || 'Appareil inconnu';
  return { name, mobile };
}

interface ProfileUser {
  id: string;
  email: string;
  name?: string | null;
  nickname?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  bio?: string | null;
  createdAt: string | Date;
}

export default function ProfilePage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [view, setView] = useState<View>('accueil');
  const [user, setUser] = useState<ProfileUser | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  // Profil fields
  const [nickname, setNickname] = useState('');
  const [bio, setBio] = useState('');
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [image, setImage] = useState<string | null>(null);
  const [photoMenu, setPhotoMenu] = useState(false);

  // Sélecteur DiceBear
  const [diceStyle, setDiceStyle] = useState(DICEBEAR_STYLES[0].key);
  const [diceSeeds, setDiceSeeds] = useState<string[]>(() => makeSeeds());

  // Social links
  const [chatWallpaper, setChatWallpaper] = useState<string | null>(null);
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});

  // Paramètres — création de groupe
  const [friends, setFriends] = useState<ChatUser[]>([]);
  const [groupName, setGroupName] = useState('');
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupMessage, setGroupMessage] = useState('');

  // Appareils connectés
  const [sessions, setSessions] = useState<DeviceSession[] | null>(null);
  const [currentToken, setCurrentToken] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);

  // Theme
  const { theme, accent, setTheme, setAccent } = useThemeStore();

  useEffect(() => {
    getSession().then(({ data }) => {
      if (!data?.user) return router.push('/');
      setCurrentToken(data.session?.token ?? null);
      // Fetch full profile from our API (includes bio, socialLinks, etc.)
      api.get('/users/me').then((res) => {
        const u = res.data;
        setUser({ ...data.user, ...u });
        setNickname(u.nickname || '');
        setBio(u.bio || '');
        setAvatarColor(u.avatarColor || AVATAR_COLORS[0]);
        setImage(u.image || null);
        setSocialLinks((u.socialLinks as Record<string, string>) || {});
        setChatWallpaper(u.chatWallpaper ?? null);
      }).catch(() => {
        setUser(data.user);
      });
    }).catch(() => {});

    loadSessions();

    api.get('/friends').then((res) => setFriends(res.data))
      .catch((err) => toast(apiErrorMessage(err, 'Chargement des amis impossible'), 'error'));
  }, []);

  async function loadSessions() {
    try {
      const { data } = await authClient.listSessions();
      setSessions((data as DeviceSession[] | null) ?? []);
    } catch {
      setSessions([]);
    }
  }

  const revokeSession = async (token: string | 'others') => {
    setRevoking(token);
    try {
      if (token === 'others') await authClient.revokeOtherSessions();
      else await authClient.revokeSession({ token });
      await loadSessions();
      toast(token === 'others' ? 'Les autres appareils sont déconnectés' : 'Appareil déconnecté', 'success');
    } catch {
      toast("Impossible de déconnecter l'appareil", 'error');
    } finally {
      setRevoking(null);
    }
  };

  /** Photo choisie ou prise depuis le menu : envoyée puis appliquée tout de suite. */
  const applyPhoto = async (file: File | null) => {
    setSaving(true);
    try {
      let url: string | null = null;
      if (file) {
        if (file.size > 15 * 1024 * 1024) { toast('Image trop lourde (max 15 Mo).', 'error'); return; }
        const { file: optimized } = await compressImage(file);
        const fd = new FormData();
        fd.append('file', optimized);
        url = (await api.post('/upload', fd)).data.url;
      }
      await api.patch('/users/me', { image: url });
      setImage(url);
      toast(url ? 'Photo de profil mise à jour' : 'Photo de profil supprimée', 'success');
    } catch (err) {
      toast(apiErrorMessage(err, 'Impossible de changer la photo'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setMessage('Image trop lourde (max 15 Mo).');
      return;
    }
    setSaving(true);
    try {
      // Compression automatique avant upload (une photo de profil n'a pas
      // besoin de peser plusieurs Mo)
      const { file: optimized } = await compressImage(file);
      const fd = new FormData();
      fd.append('file', optimized);
      const res = await api.post('/upload', fd);
      setImage(res.data.url);
    } catch {
      setMessage("Erreur lors de l'upload de la photo.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfil = async () => {
    setSaving(true);
    setMessage('');
    try {
      await api.patch('/users/me', { nickname, bio, avatarColor, image });
      setUser((u) => (u ? { ...u, nickname, bio } : u));
      // La barre de navigation recharge l'avatar et le pseudo
      window.dispatchEvent(new Event('saturn:profile-updated'));
      setMessage('Profil mis à jour !');
    } catch (err) {
      // Pseudo déjà pris ou invalide : le serveur dit pourquoi
      setMessage(apiErrorMessage(err, 'Erreur lors de la mise à jour.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLiens = async () => {
    setSaving(true);
    setMessage('');
    try {
      await api.patch('/users/me', { socialLinks });
      setMessage('Liens mis à jour !');
    } catch {
      setMessage('Erreur lors de la mise à jour.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim() || selectedFriends.length === 0) {
      setGroupMessage('Donne un nom et sélectionne au moins un ami.');
      return;
    }
    setCreatingGroup(true);
    setGroupMessage('');
    try {
      const res = await api.post('/conversations/group', {
        name: groupName.trim(),
        memberIds: selectedFriends,
      });
      setGroupMessage(`Groupe "${res.data.name}" créé !`);
      setGroupName('');
      setSelectedFriends([]);
    } catch {
      setGroupMessage('Erreur lors de la création du groupe.');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleLogout = async () => {
    // Ce navigateur ne doit plus recevoir les notifications de ce compte
    await disablePush();
    await authClient.signOut();
    // Les brouillons de ce compte ne restent pas dans le navigateur
    useDraftStore.getState().reset();
    router.push('/');
  };

  const toggleFriend = (id: string) => {
    setSelectedFriends((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const open = (v: View) => { setView(v); setMessage(''); setGroupMessage(''); };

  if (!user) {
    return <PageLoader label="Chargement du profil..." />;
  }

  const initial = (user.nickname || user.name || user.email).charAt(0).toUpperCase();
  const displayName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.name;
  const seedName = nickname || user.email?.split('@')[0] || 'saturn';
  const isDicebear = !!image && image.includes('api.dicebear.com');
  const diceList = [seedName, ...diceSeeds];
  const linkCount = Object.values(socialLinks).filter(Boolean).length;
  const memberSince = new Date(user.createdAt).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  // Sur ordinateur, le panneau de droite montre « Modifier » tant que rien n'est choisi
  const panel: Exclude<View, 'accueil'> = view === 'accueil' ? 'modifier' : view;

  const feedback = message && (
    <p className={`text-xs text-center ${message.includes('Erreur') || message.includes('trop') ? 'text-[#EF4444]' : 'text-[#10B981]'}`}>
      {message}
    </p>
  );

  return (
    <div className="flex-1 flex overflow-hidden text-[var(--sat-text)]">
      <div className="w-full max-w-6xl mx-auto flex min-h-0">

        {/* ── Colonne gauche : en-tête + rubriques ── */}
        <section
          className={classNames(
            'w-full md:w-[340px] lg:w-[400px] xl:w-[420px] md:flex-shrink-0 overflow-y-auto px-4 sm:px-6 pt-8 pb-10 md:border-r md:border-[var(--sat-border)]',
            view !== 'accueil' && 'hidden md:block',
          )}
        >
          {/* En-tête : photo, statut, nom */}
          <div className="flex items-center gap-4 pt-10">
            <div className="relative flex-shrink-0">
              {/* Bulle de statut (la bio), comme une pensée au-dessus de la photo */}
              <button
                onClick={() => open('modifier')}
                title="Modifier ma bio"
                className={classNames(
                  'absolute -top-11 left-12 z-10 max-w-[220px] px-4 py-2 rounded-2xl bg-[var(--sat-surface)] border border-[var(--sat-border-2)] text-sm hover:border-[var(--sat-accent)] transition text-left',
                  user.bio ? 'text-[var(--sat-text)]' : 'text-[var(--sat-faint)]',
                )}
              >
                <span className="block truncate">{user.bio || 'Quoi de neuf ?'}</span>
                <span className="absolute -bottom-[7px] left-6 w-3 h-3 rotate-45 bg-[var(--sat-surface)] border-r border-b border-[var(--sat-border-2)]" />
              </button>
              {/* Avatar daisyUI, rond, sur un disque beige qui le met en relief */}
              <div className={classNames('avatar', !image && 'avatar-placeholder')}>
                <div
                  className={classNames(
                    'w-24 h-24 rounded-full ring-2 ring-primary ring-offset-2 ring-offset-base-100 flex! items-center justify-center text-4xl font-black text-white',
                    !image ? `bg-gradient-to-br ${avatarColor}` : 'sat-avatar-bg',
                  )}
                >
                  {image ? <img src={mediaUrl(image)} alt="Photo de profil" className="w-full h-full object-cover" /> : initial}
                </div>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-extrabold leading-tight truncate">{user.nickname || displayName || user.email}</h1>
              <p className="text-sm text-[var(--sat-muted)] truncate mt-0.5">{user.email}</p>
            </div>
            <button
              onClick={() => setPhotoMenu(true)}
              disabled={saving}
              title="Modifier la photo"
              aria-label="Modifier la photo"
              className="w-11 h-11 rounded-full flex-shrink-0 flex items-center justify-center bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-[var(--sat-accent)] transition disabled:opacity-50"
            >
              <Camera size={20} />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
          </div>
          {photoMenu && (
            <ProfilePhotoMenu image={image} initial={initial} gradient={avatarColor}
              onPick={(f) => void applyPhoto(f)} onRemove={() => void applyPhoto(null)} onClose={() => setPhotoMenu(false)} />
          )}

          {/* Actions principales */}
          <div className="grid grid-cols-2 gap-3 mt-7">
            <PillButton icon={Pencil} label="Modifier" active={view === 'modifier'} onClick={() => open('modifier')} />
            <PillButton icon={QrCode} label="Partager" active={view === 'partager'} onClick={() => open('partager')} />
          </div>

          {/* Rubriques groupées */}
          <div className="space-y-4 mt-6">
            <Group>
              <Row icon={Laptop} label="Appareils connectés" value={sessions ? `${sessions.length} appareil${sessions.length > 1 ? 's' : ''}` : undefined} active={view === 'appareils'} onClick={() => open('appareils')} />
              <Row icon={Link2} label="Liens" value={linkCount ? `${linkCount} lien${linkCount > 1 ? 's' : ''}` : 'Aucun'} active={view === 'liens'} onClick={() => open('liens')} />
            </Group>
            <Group>
              <Row icon={Bell} label="Notifications" active={view === 'notifications'} onClick={() => open('notifications')} />
              <Row icon={Palette} label="Apparence" value={THEMES[theme]?.label} active={view === 'apparence'} onClick={() => open('apparence')} />
            </Group>
            <Group>
              <Row icon={Users} label="Amis" value={String(friends.length)} onClick={() => router.push('/friends')} />
              <Row icon={MessagesSquare} label="Nouveau groupe" active={view === 'groupe'} onClick={() => open('groupe')} />
            </Group>
            <Group>
              <Row icon={CircleUser} label="Compte" active={view === 'compte'} onClick={() => open('compte')} />
            </Group>
            <Group>
              <Row icon={LogOut} label="Se déconnecter" danger onClick={handleLogout} />
            </Group>
          </div>

          <p className="text-xs text-[var(--sat-faint)] mt-6 px-4">Membre de Saturn depuis {memberSince}.</p>
        </section>

        {/* ── Panneau de droite : détail de la rubrique ── */}
        <section
          className={classNames(
            'flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 pt-6 pb-10',
            view === 'accueil' && 'hidden md:block',
          )}
        >
          <div className="w-full max-w-xl mx-auto">
            <div className="flex items-center gap-2 mb-6">
              <button
                onClick={() => open('accueil')}
                aria-label="Retour au profil"
                className="md:hidden -ml-2 w-9 h-9 rounded-full flex items-center justify-center hover:bg-[var(--sat-hover)] transition"
              >
                <ChevronLeft size={22} />
              </button>
              <h2 className="text-xl font-extrabold">{VIEW_TITLES[panel]}</h2>
            </div>

            <div key={panel} className="space-y-4 sat-panel-in">

              {/* ── MODIFIER ── */}
              {panel === 'modifier' && (
                <>
                  <div className={`${CARD} p-4 space-y-2`}>
                    <label className={LABEL}>Pseudonyme</label>
                    <input type="text" value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="Ton pseudo affiché..." className={FIELD} />
                  </div>

                  <div className={`${CARD} p-4 space-y-2`}>
                    <label className={LABEL}>Bio</label>
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Quoi de neuf ?"
                      rows={3}
                      maxLength={280}
                      className={`${FIELD} resize-none`}
                    />
                    <p className="text-right text-[10px] text-[var(--sat-faint)]">{bio.length}/280</p>
                  </div>

                  <div className={`${CARD} p-4 space-y-3`}>
                    <div className="flex items-center justify-between gap-3">
                      <p className={LABEL}>Photo de profil</p>
                      {image && (
                        <button onClick={() => setImage(null)} className="text-xs font-semibold text-[#EF4444] hover:opacity-80 transition">
                          Retirer la photo
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => fileRef.current?.click()}
                        disabled={saving}
                        className="flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-sm font-semibold transition disabled:opacity-50"
                      >
                        <Camera size={16} /> Importer une photo
                      </button>
                      <span className="text-xs text-[var(--sat-muted)]">
                        {image ? (isDicebear ? 'Avatar généré choisi' : 'Photo importée') : 'Aucune photo'}
                      </span>
                    </div>
                    {!image && (
                      <div className="space-y-2 pt-1">
                        <p className="text-xs text-[var(--sat-muted)]">Couleur de l&apos;avatar</p>
                        <div className="flex gap-2 flex-wrap">
                          {AVATAR_COLORS.map((c) => (
                            <button
                              key={c}
                              onClick={() => setAvatarColor(c)}
                              aria-label="Choisir cette couleur"
                              className={classNames(
                                `w-8 h-8 rounded-full bg-gradient-to-br ${c} transition ring-2 ring-offset-2 ring-offset-[var(--sat-surface)]`,
                                avatarColor === c ? 'ring-[var(--sat-accent)]' : 'ring-transparent',
                              )}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Avatars DiceBear */}
                  <div className={`${CARD} p-4 space-y-3`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className={LABEL}>Avatar généré</p>
                        <p className="text-xs text-[var(--sat-faint)] mt-0.5">Choisis un style, puis une variante.</p>
                      </div>
                      <button
                        onClick={() => setDiceSeeds(makeSeeds())}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] rounded-full text-xs font-semibold text-[var(--sat-accent)] transition flex-shrink-0"
                        title="Générer de nouvelles variantes"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
                          <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                        </svg>
                        Régénérer
                      </button>
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                      {DICEBEAR_STYLES.map(({ key, label }) => (
                        <button
                          key={key}
                          onClick={() => setDiceStyle(key)}
                          className={classNames(
                            'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition flex-shrink-0',
                            diceStyle === key ? 'bg-[var(--sat-accent)] text-white' : 'bg-[var(--sat-hover)] text-[var(--sat-muted)] hover:bg-[var(--sat-active)]',
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-4 lg:grid-cols-6 gap-2">
                      {diceList.map((seed, i) => {
                        const url = dicebearUrl(diceStyle, seed);
                        const active = image === url;
                        return (
                          <button
                            key={`${diceStyle}-${seed}-${i}`}
                            onClick={() => setImage(url)}
                            title={i === 0 ? 'Basé sur ton pseudo' : 'Variante aléatoire'}
                            className={classNames(
                              'relative aspect-square rounded-full p-1.5 flex items-center justify-center transition ring-2 ring-offset-2 ring-offset-base-100 sat-avatar-bg',
                              active ? 'ring-primary' : 'ring-transparent hover:ring-primary/30',
                            )}
                          >
                            <img src={url} alt={`Avatar ${i + 1}`} className="w-full h-full object-contain" loading="lazy" />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {feedback}
                  <button onClick={handleSaveProfil} disabled={saving} className={BTN_PRIMARY}>
                    {saving ? 'Sauvegarde...' : 'Sauvegarder le profil'}
                  </button>
                </>
              )}

              {/* ── PARTAGER ── */}
              {panel === 'partager' && (
                <ShareProfilePanel
                  user={{
                    id: user.id,
                    name: user.nickname || displayName || user.email.split('@')[0],
                    bio: user.bio,
                    image,
                    avatarColor,
                  }}
                />
              )}

              {/* ── LIENS ── */}
              {panel === 'liens' && (
                <>
                  <p className="text-sm text-[var(--sat-muted)] px-1">Tes liens seront visibles sur ton profil public.</p>
                  <Group>
                    {SOCIAL_FIELDS.map(({ key, label, placeholder }) => (
                      <div key={key} className="px-5 py-3 flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-semibold text-[var(--sat-muted)] mb-0.5">{label}</p>
                          <input
                            type="url"
                            value={socialLinks[key] || ''}
                            onChange={(e) => setSocialLinks((prev) => ({ ...prev, [key]: e.target.value }))}
                            placeholder={placeholder}
                            className="w-full bg-transparent text-sm text-[var(--sat-text)] placeholder-[var(--sat-faint)] focus:outline-none"
                          />
                        </div>
                        {socialLinks[key] && (
                          <button aria-label="Effacer ce lien"
                            onClick={() => setSocialLinks((prev) => { const n = { ...prev }; delete n[key]; return n; })}
                            className="text-[var(--sat-faint)] hover:text-[#EF4444] transition text-xs flex-shrink-0"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                  </Group>
                  {feedback}
                  <button onClick={handleSaveLiens} disabled={saving} className={BTN_PRIMARY}>
                    {saving ? 'Sauvegarde...' : 'Sauvegarder les liens'}
                  </button>
                </>
              )}

              {/* ── APPAREILS CONNECTÉS ── */}
              {panel === 'appareils' && (
                <>
                  <p className="text-sm text-[var(--sat-muted)] px-1">Les navigateurs et téléphones où ton compte Saturn est ouvert.</p>
                  {sessions === null ? (
                    <p className="text-sm text-[var(--sat-muted)] px-1">Chargement…</p>
                  ) : (
                    <Group>
                      {sessions.map((s) => {
                        const d = describeDevice(s.userAgent);
                        const current = s.token === currentToken;
                        const DeviceIcon = d.mobile ? Smartphone : Laptop;
                        return (
                          <div key={s.id} className="flex items-center gap-4 px-5 py-3.5 border-b border-[var(--sat-border)] last:border-0">
                            <DeviceIcon size={22} strokeWidth={1.8} className="flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-[15px] font-medium truncate">{d.name}</p>
                              <p className={classNames('text-xs truncate', current ? 'text-[var(--sat-online)] font-semibold' : 'text-[var(--sat-muted)]')}>
                                {current ? 'Cet appareil' : `Actif le ${new Date(s.updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`}
                              </p>
                            </div>
                            {!current && (
                              <button
                                onClick={() => revokeSession(s.token)}
                                disabled={revoking !== null}
                                className="px-3 py-1.5 rounded-full text-xs font-semibold text-[#EF4444] bg-red-500/10 hover:bg-red-500/20 transition disabled:opacity-50"
                              >
                                {revoking === s.token ? '…' : 'Déconnecter'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </Group>
                  )}
                  {sessions && sessions.length > 1 && (
                    <button
                      onClick={() => revokeSession('others')}
                      disabled={revoking !== null}
                      className="w-full py-3 rounded-full bg-red-500/10 hover:bg-red-500/20 text-[#EF4444] text-sm font-semibold transition disabled:opacity-50"
                    >
                      Déconnecter tous les autres appareils
                    </button>
                  )}
                </>
              )}

              {/* ── NOTIFICATIONS ── */}
              {panel === 'notifications' && (
                <div className={CARD}>
                  <PushToggle className="p-5" />
                </div>
              )}

              {/* ── APPARENCE ── */}
              {panel === 'apparence' && (
                <div className={`${CARD} p-5 space-y-5`}>
                  <div>
                    <p className="text-xs text-[var(--sat-muted)] mb-2">Thème</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {(Object.entries(THEMES) as [ThemeName, typeof THEMES[ThemeName]][]).map(([key, t]) => (
                        <button
                          key={key}
                          onClick={() => setTheme(key)}
                          style={{ background: t.bg, border: `2px solid ${theme === key ? 'var(--sat-accent)' : t.border}` }}
                          className="rounded-2xl py-2 px-3 text-left transition"
                        >
                          <div className="w-6 h-1.5 rounded-full mb-1.5" style={{ background: t.surface, border: `1px solid ${t.border}` }} />
                          <p className="text-[11px] font-semibold" style={{ color: t.text }}>{t.label}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--sat-muted)] mb-2">Couleur d&apos;accent</p>
                    <div className="flex gap-2 flex-wrap">
                      {(Object.entries(ACCENTS) as [AccentColor, typeof ACCENTS[AccentColor]][]).map(([key, a]) => (
                        <button
                          key={key}
                          onClick={() => setAccent(key)}
                          title={a.label}
                          aria-label={a.label}
                          style={{ background: `linear-gradient(135deg, ${a.primary}, ${a.secondary})` }}
                          className={classNames(
                            'w-8 h-8 rounded-full transition ring-2 ring-offset-2 ring-offset-[var(--sat-surface)]',
                            accent === key ? 'ring-[var(--sat-accent)]' : 'ring-transparent',
                          )}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--sat-muted)] mb-2">Fond d&apos;écran des discussions</p>
                    <WallpaperPicker value={chatWallpaper} onChange={setChatWallpaper} />
                  </div>
                </div>
              )}

              {/* ── CRÉER UN GROUPE ── */}
              {panel === 'groupe' && (
                <div className={`${CARD} p-5 space-y-3`}>
                  <p className="text-xs text-[var(--sat-muted)]">Sélectionne des amis pour démarrer une conversation de groupe.</p>
                  <input type="text" value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Nom du groupe..." className={FIELD} />
                  {friends.length === 0 ? (
                    <p className="text-xs text-[var(--sat-muted)] py-2">Aucun ami disponible. Ajoute des amis d&apos;abord.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                      {friends.map((f) => (
                        <button
                          key={f.id}
                          onClick={() => toggleFriend(f.id)}
                          className={classNames(
                            'w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl transition text-left border',
                            selectedFriends.includes(f.id)
                              ? 'bg-[var(--sat-accent-glow)] border-[var(--sat-accent)]'
                              : 'bg-[var(--sat-surface)] border-[var(--sat-border)] hover:bg-[var(--sat-hover)]',
                          )}
                        >
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#C17629] to-[#D48E45] flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                            {(f.nickname || f.email).charAt(0).toUpperCase()}
                          </div>
                          <p className="flex-1 min-w-0 text-sm font-semibold truncate">{f.nickname || f.email}</p>
                          <div className={classNames(
                            'w-4 h-4 rounded-full border-2 flex-shrink-0 transition',
                            selectedFriends.includes(f.id) ? 'bg-[var(--sat-accent)] border-[var(--sat-accent)]' : 'border-[var(--sat-border-2)]',
                          )} />
                        </button>
                      ))}
                    </div>
                  )}
                  {selectedFriends.length > 0 && (
                    <p className="text-xs text-[var(--sat-muted)]">{selectedFriends.length} ami(s) sélectionné(s)</p>
                  )}
                  {groupMessage && (
                    <p className={`text-xs ${groupMessage.includes('Erreur') || groupMessage.includes('nom') ? 'text-[#EF4444]' : 'text-[#10B981]'}`}>
                      {groupMessage}
                    </p>
                  )}
                  <button onClick={handleCreateGroup} disabled={creatingGroup} className={BTN_PRIMARY}>
                    {creatingGroup ? 'Création...' : 'Créer le groupe'}
                  </button>
                </div>
              )}

              {/* ── COMPTE ── */}
              {panel === 'compte' && (
                <>
                  <Group>
                    <InfoRow label="Prénom" value={user.firstName || '—'} />
                    <InfoRow label="Nom" value={user.lastName || '—'} />
                    <InfoRow label="Email" value={user.email} />
                    <InfoRow label="Membre depuis" value={memberSince} />
                  </Group>
                  <Group>
                    <Row icon={LogOut} label="Se déconnecter" danger onClick={handleLogout} />
                  </Group>
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ── Petits composants de la page ── */

function PillButton({ icon: Icon, label, active, onClick }: { icon: LucideIcon; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={classNames(
        'flex items-center justify-center gap-2 py-2.5 rounded-full text-sm font-bold transition',
        active ? 'bg-[var(--sat-accent)] text-white' : 'bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-[var(--sat-text)]',
      )}
    >
      <Icon size={17} strokeWidth={2.2} />
      {label}
    </button>
  );
}

/** Bloc arrondi qui regroupe des lignes, séparées par un trait décalé après l'icône. */
function Group({ children }: { children: React.ReactNode }) {
  return <div className={`${CARD} overflow-hidden`}>{children}</div>;
}

function Row({ icon: Icon, label, value, active, danger, onClick }: {
  icon: LucideIcon; label: string; value?: string; active?: boolean; danger?: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={classNames(
        'group/row w-full flex items-center gap-4 pl-5 text-left transition',
        active ? 'bg-[var(--sat-active)]' : 'hover:bg-[var(--sat-hover)]',
      )}
    >
      <Icon size={22} strokeWidth={1.8} className={danger ? 'text-[#EF4444]' : 'text-[var(--sat-text)]'} />
      <span className="flex-1 min-w-0 flex items-center gap-3 py-4 pr-4 border-b border-[var(--sat-border)] group-last/row:border-transparent">
        <span className={classNames('flex-1 truncate text-[15px] font-medium', danger && 'text-[#EF4444]')}>{label}</span>
        {value && <span className="text-sm text-[var(--sat-muted)] truncate">{value}</span>}
        {!danger && <ChevronRight size={18} className="text-[var(--sat-faint)] flex-shrink-0" />}
      </span>
    </button>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[var(--sat-border)] last:border-0">
      <span className="text-sm text-[var(--sat-muted)]">{label}</span>
      <span className="text-sm font-medium truncate">{value}</span>
    </div>
  );
}
