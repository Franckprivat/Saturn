import { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Icon } from '@/components/ui/icon';
import { Sheet } from '@/components/community/community-ui';
import { Button, ErrorText, TextField } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { REPORT_REASONS, type ReportReason, type ReportTarget } from '@/lib/reports';

export interface ReportTargetRef {
  type: ReportTarget;
  /** « Léa », « ce message », « le groupe Projet »… */
  label: string;
  userId?: string;
  conversationId?: string;
  messageId?: string;
  communityId?: string;
}

/**
 * Signalement : un motif, quelques mots facultatifs, et l'action qui va avec
 * (bloquer, quitter) cochée par défaut. Anonyme pour la personne visée.
 */
export function ReportSheet({
  target,
  onClose,
  followUp,
}: {
  target: ReportTargetRef | null;
  onClose: () => void;
  followUp?: { label: string; run: () => Promise<void> | void };
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [also, setAlso] = useState(true);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setReason(null);
    setDetails('');
    setAlso(true);
    setSent(false);
    setError('');
  };

  const submit = async () => {
    if (!target || !reason) return;
    setBusy(true);
    setError('');
    try {
      await api('/reports', {
        body: {
          targetType: target.type,
          reason,
          details: details.trim() || undefined,
          userId: target.userId,
          conversationId: target.type === 'GROUP' ? target.conversationId : undefined,
          messageId: target.messageId,
          communityId: target.communityId,
        },
      });
      setSent(true);
      if (followUp && also) await followUp.run();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const toTeam = !!target?.communityId && target.type !== 'COMMUNITY';

  return (
    <Sheet
      visible={!!target}
      onClose={onClose}
      onShow={reset}
      title={sent ? 'Merci pour ton signalement' : `Signaler ${target?.label ?? ''}`}
      subtitle={sent ? undefined : 'Qu’est-ce qui ne va pas ? C’est anonyme.'}
    >
      {sent ? (
        <View style={styles.done}>
          <View style={styles.doneIcon}>
            <Icon name="checkmark" size={30} color={Colors.white} />
          </View>
          <Text style={styles.doneText}>
            {toTeam ? 'L’équipe de la communauté va l’examiner.' : 'La modération de Saturn va l’examiner.'} La personne concernée ne
            saura pas que c’est toi.
          </Text>
          <Button title="Fermer" variant="secondary" onPress={onClose} />
        </View>
      ) : (
        <>
          <ScrollView style={{ maxHeight: 330 }} contentContainerStyle={{ gap: 8 }}>
            {REPORT_REASONS.map((r) => {
              const active = reason === r.value;
              return (
                <Pressable
                  key={r.value}
                  onPress={() => setReason(r.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [styles.reason, active && styles.reasonActive, pressed && { opacity: 0.8 }]}
                >
                  <View style={[styles.radio, active && styles.radioActive]}>
                    {active && <Icon name="checkmark" size={13} color={Colors.white} />}
                  </View>
                  <Text style={styles.reasonText}>{r.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {!!reason && (
            <TextField
              value={details}
              onChangeText={setDetails}
              placeholder={reason === 'OTHER' ? 'Explique en quelques mots' : 'Détails (facultatif)'}
              maxLength={1000}
              multiline
              style={{ minHeight: 70, paddingTop: 12, textAlignVertical: 'top' }}
            />
          )}
          {!!followUp && (
            <View style={styles.follow}>
              <Text style={styles.followText}>{followUp.label}</Text>
              <Switch value={also} onValueChange={setAlso} trackColor={{ true: Colors.primary, false: Colors.border2 }} thumbColor={Colors.white} />
            </View>
          )}
          <ErrorText>{error}</ErrorText>
          <Button
            title="Signaler"
            icon="flag-outline"
            variant="danger"
            loading={busy}
            disabled={!reason || (reason === 'OTHER' && !details.trim())}
            onPress={submit}
          />
        </>
      )}
    </Sheet>
  );
}

const styles = themedStyles(() => ({
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border2,
    backgroundColor: Colors.surface,
  },
  reasonActive: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.border2, alignItems: 'center', justifyContent: 'center' },
  radioActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  reasonText: { flex: 1, fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  follow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 6 },
  followText: { flex: 1, fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  done: { alignItems: 'center', gap: 16, paddingVertical: 8 },
  doneIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  doneText: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center', lineHeight: 21, paddingHorizontal: 8 },
}));
