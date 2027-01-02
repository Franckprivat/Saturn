'use client';

import { useState } from 'react';
import { CloseIcon, PlusIcon, TrashIcon } from '@/components/ui/Icons';

interface Props {
  onSend: (poll: { question: string; options: string[]; multiple: boolean }) => Promise<string | null>;
  onClose: () => void;
}

const MAX_OPTIONS = 12;

/** Fenêtre de création d'un sondage : question, options, choix multiples. */
export function PollComposer({ onSend, onClose }: Props) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [multiple, setMultiple] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const filled = options.map((o) => o.trim()).filter(Boolean);
  const canSend = question.trim().length > 0 && new Set(filled.map((o) => o.toLowerCase())).size >= 2;

  const setOption = (i: number, value: string) => {
    setOptions((prev) => {
      const next = prev.map((o, j) => (j === i ? value : o));
      // Une case vide s'ajoute dès que la dernière est remplie
      if (i === next.length - 1 && value.trim() && next.length < MAX_OPTIONS) next.push('');
      return next;
    });
  };

  const submit = async () => {
    if (!canSend || sending) return;
    setSending(true);
    setError('');
    const err = await onSend({ question: question.trim(), options: filled, multiple });
    setSending(false);
    if (err) setError(err);
    else onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.45)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Créer un sondage"
        className="w-full max-w-md rounded-2xl shadow-2xl flex flex-col max-h-[90vh]"
        style={{ background: 'var(--sat-panel)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }}
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-base font-bold">Créer un sondage</h2>
          <button onClick={onClose} aria-label="Fermer" className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--sat-hover)]" style={{ color: 'var(--sat-muted)' }}>
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="px-5 pb-2 overflow-y-auto">
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--sat-muted)' }}>Question</label>
          <input autoFocus value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200}
            placeholder="Pose ta question"
            className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none"
            style={{ background: 'var(--sat-surface)', border: '1.5px solid var(--sat-border-2)', color: 'var(--sat-text)' }} />

          <label className="block text-xs font-semibold mt-4 mb-1" style={{ color: 'var(--sat-muted)' }}>Options</label>
          <div className="space-y-2">
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input value={o} onChange={(e) => setOption(i, e.target.value)} maxLength={100}
                  placeholder={`Option ${i + 1}`}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void submit(); } }}
                  className="flex-1 px-3 py-2 rounded-xl text-sm focus:outline-none"
                  style={{ background: 'var(--sat-surface)', border: '1.5px solid var(--sat-border-2)', color: 'var(--sat-text)' }} />
                {options.length > 2 && (
                  <button onClick={() => setOptions((prev) => prev.filter((_, j) => j !== i))} aria-label={`Retirer l'option ${i + 1}`}
                    className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--sat-hover)]" style={{ color: 'var(--sat-faint)' }}>
                    <TrashIcon size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {options.length < MAX_OPTIONS && options.every((o) => o.trim()) && (
            <button onClick={() => setOptions((prev) => [...prev, ''])}
              className="mt-2 flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--sat-accent)' }}>
              <PlusIcon size={14} /> Ajouter une option
            </button>
          )}

          <button type="button" role="switch" aria-checked={multiple} onClick={() => setMultiple((v) => !v)}
            className="mt-4 w-full flex items-center justify-between gap-3 select-none text-left">
            <span className="text-sm">Autoriser plusieurs réponses</span>
            <span className="relative w-10 h-6 rounded-full transition-colors flex-shrink-0"
              style={{ background: multiple ? 'var(--sat-accent)' : 'var(--sat-border-2)' }}>
              <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ease-out"
                style={{ transform: multiple ? 'translateX(16px)' : 'none' }} />
            </span>
          </button>
          {error && <p className="mt-3 text-xs" style={{ color: '#B3261E' }}>{error}</p>}
        </div>

        <div className="flex justify-end gap-2 px-5 py-4" style={{ borderTop: '1px solid var(--sat-border)' }}>
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[var(--sat-hover)]" style={{ color: 'var(--sat-muted)' }}>Annuler</button>
          <button onClick={() => void submit()} disabled={!canSend || sending}
            className="px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-40"
            style={{ background: 'var(--sat-accent)', color: '#fff' }}>
            {sending ? 'Envoi…' : 'Envoyer le sondage'}
          </button>
        </div>
      </div>
    </div>
  );
}
