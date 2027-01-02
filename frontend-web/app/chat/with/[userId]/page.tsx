'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { Spinner } from '@/components/ui/Spinner';

/**
 * Lien « Écris à … » des notifications de nouvel ami : ouvre (ou crée) la
 * discussion privée avec cette personne, puis bascule sur /chat.
 */
export default function ChatWithPage() {
  const { userId } = useParams<{ userId: string }>();
  const router = useRouter();
  const [error, setError] = useState('');

  useEffect(() => {
    api.post('/conversations/dm', { userId })
      .then((res) => router.replace(`/chat?conversationId=${res.data.id}`))
      .catch((err) => setError(apiErrorMessage(err, 'Impossible d’ouvrir la discussion')));
  }, [userId, router]);

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--sat-main)', color: 'var(--sat-muted)' }}>
      {error ? <p className="text-sm">{error}</p> : <Spinner size={24} />}
    </div>
  );
}
