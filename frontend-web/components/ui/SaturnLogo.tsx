interface SaturnLogoProps {
  size?: number;
  className?: string;
  /** Force la couleur : 'auto' suit le thème, 'dark' = noir, 'light' = blanc */
  tone?: 'auto' | 'dark' | 'light';
  /** Ajoute un drop-shadow coloré (accent) + ombre douce pour que le logo ressorte */
  glow?: boolean;
}

export function SaturnLogo({ size = 40, className = '', tone = 'auto', glow = false }: SaturnLogoProps) {
  // /logo.png est BLANC : invert(1) → rendu noir ('dark'), invert(0) → rendu blanc ('light')
  const invert = tone === 'auto' ? 'var(--logo-invert, 1)' : tone === 'dark' ? '1' : '0';
  const filter = glow
    ? `invert(${invert}) drop-shadow(0 0 10px var(--sat-accent-glow)) drop-shadow(0 0 20px var(--sat-accent-glow)) drop-shadow(0 3px 10px rgba(0,0,0,0.18))`
    : `invert(${invert})`;
  return (
    <img
      src="/logo.png"
      alt="Saturn"
      width={size}
      height={size}
      className={className}
      style={{ objectFit: 'contain', display: 'block', filter }}
    />
  );
}
