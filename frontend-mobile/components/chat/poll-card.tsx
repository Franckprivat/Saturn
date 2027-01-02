import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/ui/icon';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { useConvTheme } from '@/lib/conv-theme';
import { displayName, formatTime } from '@/lib/format';
import { getSocket } from '@/lib/socket';
import type { ChatMessage, PollData } from '@/lib/types';
import { useChatStore } from '@/store/chat';

export function pollOf(m: ChatMessage): PollData | null {
  const poll = (m.metadata as { poll?: PollData } | null | undefined)?.poll;
  return poll && Array.isArray(poll.options) ? poll : null;
}

/**
 * Sondage dans une discussion (comme WhatsApp) : un appui sur une option vote
 * ou retire son vote ; les barres montrent la part de votants.
 */
export function PollCard({ message: m, myId, onLongPress }: { message: ChatMessage; myId?: string; onLongPress: () => void }) {
  const theme = useConvTheme();
  const [showVoters, setShowVoters] = useState(false);
  const participants = useChatStore((s) => s.conversations.find((c) => c.id === m.conversationId)?.participants);
  const poll = pollOf(m);
  if (!poll) return null;
  const mine = m.sender?.id === myId;

  const votes = m.pollVotes ?? [];
  const voters = new Set(votes.map((v) => v.userId));
  const chosen = new Set(votes.filter((v) => v.userId === myId).map((v) => v.optionId));
  const countOf = (id: string) => votes.filter((v) => v.optionId === id).length;
  const max = Math.max(0, ...poll.options.map((o) => countOf(o.id)));
  const nameOf = (id: string) =>
    id === myId ? 'Vous' : displayName(participants?.find((p) => p.user.id === id)?.user) || 'Quelqu’un';

  const vote = (optionId: string) => {
    const next = poll.multiple
      ? chosen.has(optionId) ? [...chosen].filter((id) => id !== optionId) : [...chosen, optionId]
      : chosen.has(optionId) ? [] : [optionId];
    getSocket()?.emit('vote_poll', { messageId: m.id, optionIds: next });
  };

  return (
    <View style={[styles.line, mine ? { justifyContent: 'flex-end' } : { justifyContent: 'flex-start' }]}>
      <Pressable onLongPress={onLongPress} delayLongPress={300} style={styles.card}>
        <View style={styles.head}>
          <Icon name="stats-chart" size={13} color={theme.accent} />
          <Text style={[styles.kicker, { color: theme.accent }]}>SONDAGE</Text>
        </View>
        {!mine && <Text style={styles.author}>{displayName(m.sender)}</Text>}
        <Text style={styles.question}>{poll.question}</Text>
        <Text style={styles.hint}>{poll.multiple ? 'Choisis une ou plusieurs options' : 'Choisis une option'}</Text>

        {poll.options.map((o) => {
          const count = countOf(o.id);
          const pct = voters.size ? count / voters.size : 0;
          const on = chosen.has(o.id);
          const leading = count > 0 && count === max;
          return (
            <Pressable key={o.id} onPress={() => vote(o.id)} style={styles.option}
              accessibilityRole={poll.multiple ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }}
              accessibilityLabel={`${o.text}, ${count} vote${count > 1 ? 's' : ''}`}>
              <View style={styles.optionRow}>
                <View style={[styles.check, poll.multiple ? { borderRadius: 6 } : { borderRadius: 11 },
                  on ? { backgroundColor: theme.accent, borderColor: theme.accent } : null]}>
                  {on && <Icon name="checkmark" size={14} color="#fff" />}
                </View>
                <Text style={styles.optionText}>{o.text}</Text>
                <Text style={[styles.count, leading && { color: theme.accent }]}>{count}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.round(pct * 100)}%`, backgroundColor: leading ? theme.accent : Colors.faint }]} />
              </View>
              {showVoters && count > 0 && (
                <Text style={styles.voters}>
                  {votes.filter((v) => v.optionId === o.id).map((v) => nameOf(v.userId)).join(', ')}
                </Text>
              )}
            </Pressable>
          );
        })}

        <View style={styles.footer}>
          <Text style={styles.meta}>
            {voters.size === 0 ? 'Aucun vote' : voters.size === 1 ? '1 votant' : `${voters.size} votants`} · {formatTime(m.createdAt)}
          </Text>
          {voters.size > 0 && (
            <Pressable onPress={() => setShowVoters((v) => !v)} hitSlop={8}>
              <Text style={[styles.link, { color: theme.accent }]}>{showVoters ? 'Masquer les votes' : 'Voir les votes'}</Text>
            </Pressable>
          )}
        </View>
      </Pressable>
    </View>
  );
}

const styles = themedStyles(() => ({
  line: { flexDirection: 'row', paddingHorizontal: 10, marginTop: 8 },
  card: {
    width: '82%',
    maxWidth: 340,
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border2,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  kicker: { fontSize: 11, fontFamily: Fonts.bold, letterSpacing: 0.6 },
  author: { fontSize: 12, fontFamily: Fonts.semibold, color: Colors.muted, marginTop: 2 },
  question: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text, marginTop: 3 },
  hint: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint, marginTop: 1, marginBottom: 6 },
  option: { paddingVertical: 6 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderColor: Colors.border2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { flex: 1, fontSize: 15, fontFamily: Fonts.regular, color: Colors.text },
  count: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.muted },
  track: { height: 6, borderRadius: 3, backgroundColor: Colors.hover, marginTop: 6, marginLeft: 32, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  voters: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.muted, marginTop: 4, marginLeft: 32 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  meta: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.muted },
  link: { fontSize: 12, fontFamily: Fonts.bold },
}));
