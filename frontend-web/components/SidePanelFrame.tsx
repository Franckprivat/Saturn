'use client';

/**
 * Cadre des panneaux latéraux (fiche contact, infos du groupe, membres d'une communauté).
 *
 * - Téléphone : le panneau s'affiche lui-même en plein écran (fixed inset-0).
 * - Tablette (768 à 1023 px) : il glisse par-dessus la discussion, à droite,
 *   avec un voile qui le ferme au toucher. Sans ça, la discussion était
 *   écrasée en une colonne de quelques mots.
 * - Ordinateur (1024 px et plus) : il reste une colonne à côté de la discussion.
 */
export function SidePanelFrame({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="hidden md:block lg:hidden fixed inset-0 z-30 bg-black/30"
      />
      <div className="flex flex-shrink-0 md:max-lg:fixed md:max-lg:inset-y-0 md:max-lg:right-0 md:max-lg:z-40 md:max-lg:max-w-[90vw] md:max-lg:shadow-2xl">
        {children}
      </div>
    </>
  );
}
