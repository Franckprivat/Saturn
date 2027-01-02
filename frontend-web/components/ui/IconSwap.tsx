import type { ReactNode } from 'react';

/**
 * Deux icônes qui basculent en tournant (composant « swap » de daisyUI),
 * pour les boutons à deux états : micro coupé / ouvert, caméra coupée / active.
 */
export function IconSwap({ active, on, off }: { active: boolean; on: ReactNode; off: ReactNode }) {
  return (
    <span aria-hidden className={`swap swap-rotate ${active ? 'swap-active' : ''}`}>
      <span className="swap-on flex">{on}</span>
      <span className="swap-off flex">{off}</span>
    </span>
  );
}
