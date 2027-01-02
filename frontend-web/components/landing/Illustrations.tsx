import { Mic, Phone, Video, CheckCheck, Play, Volume2, Hash, Crown } from 'lucide-react';

/*
 * Illustrations de l'accueil, dessinées en HTML/CSS avec les couleurs de
 * Saturn : elles reprennent des éléments qui existent vraiment dans l'appli
 * (bulles, accusés de lecture, réactions, message vocal, thèmes), sans
 * prétendre être des captures d'écran.
 */

const panel = 'relative rounded-[1.75rem] overflow-hidden aspect-[4/3] w-full';

function Bubble({ mine = false, children }: { mine?: boolean; children: React.ReactNode }) {
  return (
    <div
      className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-[15px] leading-snug shadow-sm ${
        mine ? 'self-end bg-[#9D5A14] text-white rounded-br-md' : 'self-start bg-white text-[#2B2A27] rounded-bl-md'
      }`}
    >
      {children}
    </div>
  );
}

/** Appel vidéo : deux vignettes et la barre de boutons */
export function CallIllustration() {
  return (
    <div className={`${panel} bg-[#2B2A27] p-5 sm:p-7 flex flex-col`} aria-hidden>
      <div className="flex items-center justify-between text-white/80 text-sm font-semibold">
        <span>Léa Martin</span>
        <span className="tabular-nums">12:48</span>
      </div>
      <div className="flex-1 mt-4 rounded-2xl bg-gradient-to-br from-[#7A4410] to-[#8A4F17] flex items-center justify-center relative">
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white/20 ring-8 ring-white/10 flex items-center justify-center font-display text-4xl font-semibold text-white">
          L
        </div>
        <div className="absolute right-3 bottom-3 w-[28%] aspect-[3/4] rounded-xl bg-[#4A463F] border-2 border-white/20 flex items-center justify-center font-display text-xl font-semibold text-white">
          V
        </div>
      </div>
      <div className="mt-5 flex justify-center gap-4">
        {[Mic, Video, Volume2].map((Icon, i) => (
          <span key={i} className="w-12 h-12 rounded-full bg-white/10 text-white flex items-center justify-center">
            <Icon size={20} />
          </span>
        ))}
        <span className="w-12 h-12 rounded-full bg-[#B3261E] text-white flex items-center justify-center">
          <Phone size={20} className="rotate-[135deg]" />
        </span>
      </div>
    </div>
  );
}

/** Temps réel : « en train d'écrire » et accusés de lecture */
export function RealtimeIllustration() {
  return (
    <div className={`${panel} bg-[#F3E6D6] p-5 sm:p-8 flex flex-col justify-end gap-3`} aria-hidden>
      <Bubble>On se retrouve à quelle heure ?</Bubble>
      <Bubble mine>
        Vers 19 h, ça te va ?
        <span className="ml-2 inline-flex align-middle text-white/80">
          <CheckCheck size={16} />
        </span>
      </Bubble>
      <div className="self-start bg-white rounded-2xl rounded-bl-md px-4 py-3 shadow-sm flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="landing-typing-dot w-2 h-2 rounded-full bg-[#716B62]" style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </div>
      <p className="text-sm font-semibold text-[#8A4F17]">Léa est en train d’écrire…</p>
    </div>
  );
}

/** S'exprimer : réactions, émojis et message vocal */
export function ExpressIllustration() {
  const bars = [8, 14, 22, 12, 26, 18, 10, 24, 16, 28, 12, 20, 9, 18, 26, 11, 16, 22, 8, 14, 24, 12, 19, 27, 10, 17, 13, 21, 9, 6];
  return (
    <div className={`${panel} bg-[#E9E4F2] p-5 sm:p-8 flex flex-col justify-center gap-4`} aria-hidden>
      <div className="self-start">
        <Bubble>Regarde la photo du week-end 🏕️</Bubble>
        <div className="mt-1.5 flex gap-1.5">
          {['😍 3', '🔥 2', '😂 1'].map((r) => (
            <span key={r} className="px-2.5 py-1 rounded-full bg-white text-sm font-semibold text-[#2B2A27] border border-[rgba(60,52,40,0.10)]">
              {r}
            </span>
          ))}
        </div>
      </div>
      <div className="self-end flex items-center gap-3 bg-[#9D5A14] text-white rounded-2xl rounded-br-md px-4 py-3 shadow-sm w-[80%]">
        <span className="w-10 h-10 shrink-0 rounded-full bg-white/20 flex items-center justify-center">
          <Play size={18} fill="currentColor" strokeWidth={2.5} strokeLinejoin="round" className="ml-0.5" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between h-8">
            {bars.map((h, i) => (
              <span key={i} className="w-[3px] rounded-full" style={{ height: `${h}px`, background: i < 11 ? '#fff' : 'rgba(255,255,255,0.45)' }} />
            ))}
          </div>
          <div className="flex items-center justify-between mt-0.5 text-[11px] text-white/80">
            <span className="flex items-center gap-1 tabular-nums"><Mic size={12} strokeWidth={2.25} />0:14</span>
            <span className="font-bold px-1.5 py-px rounded-full bg-white/20 text-white">1×</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Thèmes : les palettes proposées dans Apparence */
export function ThemesIllustration() {
  const themes = [
    { name: 'Amber', bg: '#F5F4EE', side: '#EFEDE4', accent: '#9D5A14', text: '#2B2A27' },
    { name: 'Dark', bg: '#0B0F19', side: '#131C2B', accent: '#60A5FA', text: '#E8EDF5' },
    { name: 'Midnight', bg: '#0B0A1A', side: '#161334', accent: '#A78BFA', text: '#EAE6FF' },
    { name: 'Forest', bg: '#0A1A0A', side: '#142114', accent: '#34D399', text: '#E8F5E8' },
  ];
  return (
    <div className={`${panel} bg-[#DDEBE3] p-5 sm:p-8 grid grid-cols-2 gap-3 sm:gap-4`} aria-hidden>
      {themes.map((t) => (
        <div key={t.name} className="rounded-2xl overflow-hidden shadow-sm flex flex-col" style={{ background: t.bg }}>
          <div className="flex flex-1">
            <div className="w-1/3" style={{ background: t.side }} />
            <div className="flex-1 p-2.5 flex flex-col justify-end gap-1.5">
              <span className="h-2.5 w-3/4 rounded-full opacity-30" style={{ background: t.text }} />
              <span className="h-2.5 w-1/2 rounded-full self-end" style={{ background: t.accent }} />
            </div>
          </div>
          <span className="px-3 py-1.5 text-sm font-semibold" style={{ color: t.text, background: t.side }}>
            {t.name}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Communauté : salons rangés par catégorie et rôles des membres */
export function CommunityIllustration() {
  const groups = [
    { name: 'Salons textuels', items: ['général', 'entraide', 'annonces'], voice: false },
    { name: 'Salons vocaux', items: ['Café', 'Pair programming'], voice: true },
  ];
  const members = [
    { n: 'Sofia', role: 'Propriétaire', c: '#9D5A14', crown: true },
    { n: 'Karim', role: 'Admin', c: '#2563EB' },
    { n: 'Léa', role: 'Membre', c: '#C96442' },
    { n: 'Thomas', role: 'Membre', c: '#0F7A4E' },
  ];
  return (
    <div className={`${panel} bg-[#DCE7F2] p-5 sm:p-7 grid grid-cols-[1.1fr_1fr] gap-3 sm:gap-4`} aria-hidden>
      <div className="rounded-2xl bg-white p-4 shadow-sm flex flex-col gap-4">
        <p className="font-display font-semibold text-[#2B2A27]">Dev &amp; Café ☕</p>
        {groups.map((g) => (
          <div key={g.name}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#716B62]">{g.name}</p>
            <ul className="mt-2 space-y-1">
              {g.items.map((it, i) => (
                <li
                  key={it}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm ${
                    !g.voice && i === 0 ? 'bg-[#F3E6D6] text-[#2B2A27] font-semibold' : 'text-[#6B655C]'
                  }`}
                >
                  {g.voice ? <Volume2 size={14} /> : <Hash size={14} />}
                  <span className="truncate">{it}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#716B62]">Membres</p>
        <ul className="mt-3 space-y-3">
          {members.map((m) => (
            <li key={m.n} className="flex items-center gap-2.5">
              <span className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-white text-sm font-bold" style={{ background: m.c }}>
                {m.n[0]}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1 text-sm font-semibold text-[#2B2A27]">
                  {m.n} {m.crown && <Crown size={12} className="text-[#9D5A14]" />}
                </span>
                <span className="block text-xs text-[#716B62]">{m.role}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
