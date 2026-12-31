interface SpinnerProps {
  size?: number;
  className?: string;
}

/** Spinner simple — composant « loading » de daisyUI, à la couleur d'accent */
export function Spinner({ size = 24, className = '' }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label="Chargement"
      className={`loading loading-spinner ${className}`}
      style={{ width: size, color: 'var(--sat-accent)' }}
    />
  );
}

/** Écran de chargement plein — logo Saturn entouré d'un anneau qui tourne */
export function PageLoader({ label = 'Chargement...' }: { label?: string }) {
  return (
    <div
      className="flex-1 w-full h-full flex flex-col items-center justify-center gap-8"
      style={{ background: 'var(--sat-void)' }}
    >
      <div className="relative flex items-center justify-center" style={{ width: 160, height: 160 }}>
        {/* Halo */}
        <span
          className="absolute rounded-full"
          style={{
            width: 160, height: 160,
            background: 'radial-gradient(circle, var(--sat-accent-glow), transparent 65%)',
          }}
        />
        {/* Anneau qui tourne */}
        <span
          className="absolute rounded-full animate-spin"
          style={{
            width: 148, height: 148,
            border: '3px solid var(--sat-border-2)',
            borderTopColor: 'var(--sat-accent)',
          }}
        />
        {/* Logo */}
        <img
          src="/logo.png"
          alt="Saturn"
          width={112}
          height={112}
          className="relative"
          style={{
            objectFit: 'contain',
            display: 'block',
            filter: 'invert(var(--logo-invert, 0)) drop-shadow(0 0 12px var(--sat-accent-glow)) drop-shadow(0 0 24px var(--sat-accent-glow)) drop-shadow(0 4px 10px rgba(0,0,0,0.15))',
          }}
        />
      </div>
      <div className="flex flex-col items-center gap-1">
        <span className="font-display text-lg font-medium" style={{ color: 'var(--sat-text)' }}>Saturn</span>
        <span className="text-xs tracking-widest uppercase" style={{ color: 'var(--sat-muted)' }}>{label}</span>
      </div>
    </div>
  );
}

/** Trois points animés (daisyUI « loading-dots ») — pour « en train d'écrire » ou un chargement inline */
export function DotsLoader({ color = 'var(--sat-muted)', size = 20 }: { color?: string; size?: number }) {
  return <span aria-hidden className="loading loading-dots" style={{ width: size, color }} />;
}
