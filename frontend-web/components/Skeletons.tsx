/**
 * Squelettes de chargement (composant « skeleton » de daisyUI) : la forme du
 * contenu apparaît tout de suite et scintille doucement, au lieu d'un spinner
 * seul au milieu d'une zone vide. Les teintes suivent le thème Saturn.
 */

/** Lignes façon liste de conversations ou d'amis : avatar + deux lignes de texte */
export function ListSkeleton({ rows = 5, avatar = 'rounded-full', card = false }: { rows?: number; avatar?: string; card?: boolean }) {
  return (
    <div role="status" aria-label="Chargement" className="flex flex-col gap-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className={`flex items-center gap-3 ${card ? 'rounded-xl px-3 md:px-4 py-3' : 'px-2 py-2'}`}
          style={card ? { background: 'var(--sat-surface)', border: '1px solid var(--sat-border)' } : undefined}
        >
          <div className={`skeleton ${avatar} ${card ? 'w-11 h-11' : 'w-9 h-9'} flex-shrink-0`} />
          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <div className="skeleton h-3 rounded" style={{ width: `${55 - (i % 3) * 10}%` }} />
            <div className="skeleton h-2.5 rounded" style={{ width: `${80 - (i % 2) * 20}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Bulles de messages alternées, pour l'ouverture d'une conversation ou d'un salon */
export function MessagesSkeleton({ rows = 6 }: { rows?: number }) {
  const widths = [52, 34, 64, 28, 46, 38];
  return (
    <div role="status" aria-label="Chargement des messages" className="flex flex-col gap-3 py-2">
      {Array.from({ length: rows }).map((_, i) => {
        const mine = i % 3 === 1;
        return (
          <div key={i} className={`flex items-end gap-2 ${mine ? 'justify-end' : ''}`}>
            {!mine && <div className="skeleton w-8 h-8 rounded-full flex-shrink-0" />}
            <div className="skeleton h-9 rounded-2xl" style={{ width: `${widths[i % widths.length]}%` }} />
          </div>
        );
      })}
    </div>
  );
}

/** Cartes de la grille des communautés */
export function CardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Chargement" className="grid grid-cols-2 sm:grid-cols-3 gap-3 md:gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col items-center gap-3 p-5 rounded-2xl"
          style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border)' }}>
          <div className="skeleton w-16 h-16 rounded-2xl" />
          <div className="flex flex-col items-center gap-2 w-full">
            <div className="skeleton h-3 w-2/3 rounded" />
            <div className="skeleton h-2.5 w-1/3 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}
