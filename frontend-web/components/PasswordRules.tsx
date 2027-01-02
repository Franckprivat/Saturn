import { passwordRules } from '@/lib/credential-rules';

/** Liste des règles du mot de passe, cochées au fur et à mesure de la saisie. */
export function PasswordRules({ password }: { password: string }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs" aria-label="Règles du mot de passe">
      {passwordRules(password).map((rule) => (
        <li
          key={rule.label}
          className={`flex items-center gap-1.5 transition-colors ${rule.ok ? 'text-[#0F7A4E]' : 'text-[#716B62]'}`}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {rule.ok ? <polyline points="20 6 9 17 4 12" /> : <circle cx="12" cy="12" r="3" />}
          </svg>
          <span>{rule.label}</span>
          <span className="sr-only">{rule.ok ? ' : respectée' : ' : manquante'}</span>
        </li>
      ))}
    </ul>
  );
}
