'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { toast } from '@/components/ui/Toast';
import { ClockIcon, CloseIcon, TrashIcon } from '@/components/ui/Icons';

export interface ScheduledMessage {
  id: string;
  content: string;
  sendAt: string;
}

/** « aujourd'hui à 20:00 », « demain à 09:00 », « lun. 6 janv. à 09:00 » */
export function formatSendAt(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
  if (d.toDateString() === now.toDateString()) return `aujourd'hui à ${time}`;
  if (d.toDateString() === tomorrow.toDateString()) return `demain à ${time}`;
  return `${d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} à ${time}`;
}

/** Valeur d'un <input type="datetime-local"> (heure locale). */
function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function quickChoices() {
  const now = new Date();
  const inHour = new Date(now.getTime() + 60 * 60 * 1000);
  inHour.setSeconds(0, 0);
  const tonight = new Date(now); tonight.setHours(20, 0, 0, 0);
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1); tomorrow.setHours(9, 0, 0, 0);
  const monday = new Date(now);
  monday.setDate(now.getDate() + (((8 - now.getDay()) % 7) || 7)); monday.setHours(9, 0, 0, 0);
  return [
    { label: 'Dans 1 heure', date: inHour },
    ...(tonight.getTime() - now.getTime() > 30 * 60 * 1000 ? [{ label: 'Ce soir, 20:00', date: tonight }] : []),
    { label: 'Demain, 09:00', date: tomorrow },
    { label: 'Lundi, 09:00', date: monday },
  ];
}

/** Choix de l'heure d'envoi d'un message programmé (comme Telegram). */
export function ScheduleDialog({ conversationId, content, replyToId, onScheduled, onClose }: {
  conversationId: string;
  content: string;
  replyToId?: string;
  onScheduled: (m: ScheduledMessage) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(() => toLocalInput(new Date(Date.now() + 60 * 60 * 1000)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const schedule = async (date: Date) => {
    if (Number.isNaN(date.getTime())) { setError('Choisis une date et une heure'); return; }
    if (date.getTime() < Date.now() + 60 * 1000) { setError('Choisis une heure dans le futur'); return; }
    setSaving(true);
    setError('');
    try {
      const res = await api.post(`/conversations/${conversationId}/messages/scheduled`, {
        content, sendAt: date.toISOString(), ...(replyToId ? { replyToId } : {}),
      });
      toast(`Message programmé pour ${formatSendAt(res.data.sendAt)}`, 'success');
      onScheduled(res.data);
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, 'Impossible de programmer ce message'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.45)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Programmer l'envoi"
        className="w-full max-w-sm rounded-2xl shadow-2xl"
        style={{ background: 'var(--sat-panel)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }}
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="text-base font-bold flex items-center gap-2"><ClockIcon size={18} /> Programmer l&apos;envoi</h2>
          <button onClick={onClose} aria-label="Fermer" className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--sat-hover)]" style={{ color: 'var(--sat-muted)' }}>
            <CloseIcon size={18} />
          </button>
        </div>
        <p className="mx-5 mt-2 px-3 py-2 rounded-xl text-sm line-clamp-3 break-words" style={{ background: 'var(--sat-surface)', color: 'var(--sat-muted)' }}>
          {content}
        </p>
        <div className="px-5 pt-3 grid grid-cols-2 gap-2">
          {quickChoices().map((c) => (
            <button key={c.label} onClick={() => void schedule(c.date)} disabled={saving}
              className="px-3 py-2 rounded-xl text-sm font-medium text-left transition hover:bg-[var(--sat-active)] disabled:opacity-50"
              style={{ background: 'var(--sat-hover)' }}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="px-5 pt-4">
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--sat-muted)' }}>Autre date</label>
          <input type="datetime-local" value={value} min={toLocalInput(new Date())} onChange={(e) => setValue(e.target.value)}
            className="w-full px-3 py-2 rounded-xl text-sm focus:outline-none"
            style={{ background: 'var(--sat-surface)', border: '1.5px solid var(--sat-border-2)', color: 'var(--sat-text)', colorScheme: 'light dark' }} />
          {error && <p className="mt-2 text-xs" style={{ color: '#B3261E' }}>{error}</p>}
        </div>
        <div className="flex justify-end gap-2 px-5 py-4">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[var(--sat-hover)]" style={{ color: 'var(--sat-muted)' }}>Annuler</button>
          <button onClick={() => void schedule(new Date(value))} disabled={saving}
            className="px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-40" style={{ background: 'var(--sat-accent)', color: '#fff' }}>
            {saving ? 'Enregistrement…' : 'Programmer'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Mes messages programmés dans la discussion ouverte : liste et annulation. */
export function useScheduledMessages(conversationId: string, socket: Socket | null) {
  const [items, setItems] = useState<ScheduledMessage[]>([]);
  const refresh = useCallback(() => {
    api.get<ScheduledMessage[]>(`/conversations/${conversationId}/messages/scheduled`)
      .then((r) => setItems(r.data ?? []))
      .catch(() => setItems([]));
  }, [conversationId]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    if (!socket) return;
    const onSent = ({ id }: { id: string }) => setItems((prev) => prev.filter((m) => m.id !== id));
    const onFailed = ({ id }: { id: string }) => {
      setItems((prev) => prev.filter((m) => m.id !== id));
      toast('Un message programmé n\'a pas pu être envoyé', 'error');
    };
    socket.on('scheduled_sent', onSent);
    socket.on('scheduled_failed', onFailed);
    return () => { socket.off('scheduled_sent', onSent); socket.off('scheduled_failed', onFailed); };
  }, [socket]);

  const add = (m: ScheduledMessage) =>
    setItems((prev) => [...prev, m].sort((a, b) => a.sendAt.localeCompare(b.sendAt)));
  const cancel = async (id: string) => {
    try {
      await api.delete(`/conversations/${conversationId}/messages/scheduled/${id}`);
      setItems((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      toast(apiErrorMessage(err, 'Annulation impossible'), 'error');
    }
  };
  return { items, add, cancel };
}

/** Bandeau « N messages programmés » au-dessus de la zone de saisie. */
export function ScheduledBar({ items, onCancel }: { items: ScheduledMessage[]; onCancel: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return (
    <div className="mb-2 rounded-xl overflow-hidden" style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold" style={{ color: 'var(--sat-accent)' }}>
        <ClockIcon size={14} />
        {items.length > 1 ? `${items.length} messages programmés` : `1 message programmé, ${formatSendAt(items[0].sendAt)}`}
        <span className="ml-auto" style={{ color: 'var(--sat-muted)' }}>{open ? 'Masquer' : 'Voir'}</span>
      </button>
      {open && (
        <ul className="max-h-48 overflow-y-auto" style={{ borderTop: '1px solid var(--sat-border)' }}>
          {items.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-3 py-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate" style={{ color: 'var(--sat-text)' }}>{m.content}</p>
                <p className="text-[11px]" style={{ color: 'var(--sat-faint)' }}>Envoi {formatSendAt(m.sendAt)}</p>
              </div>
              <button onClick={() => onCancel(m.id)} title="Annuler l'envoi" aria-label="Annuler l'envoi"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--sat-hover)]" style={{ color: '#B3261E' }}>
                <TrashIcon size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
