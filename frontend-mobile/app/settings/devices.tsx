import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { Icon } from '@/components/ui/icon';
import { Button, Loading } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { authClient } from '@/lib/auth-client';
import { deviceName, useDeviceSessions, type DeviceSession } from '@/lib/devices';

function lastActive(d: string | Date) {
  return new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function DevicesScreen() {
  const { sessions, error, refresh } = useDeviceSessions();
  const [busy, setBusy] = useState(false);

  const revoke = (s: DeviceSession) =>
    Alert.alert('Déconnecter cet appareil ?', deviceName(s.userAgent).label, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Déconnecter',
        style: 'destructive',
        onPress: async () => {
          await authClient.revokeSession({ token: s.token });
          await refresh();
        },
      },
    ]);

  const revokeOthers = async () => {
    setBusy(true);
    try {
      await authClient.revokeOtherSessions();
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Appareils connectés' }} />
      <Text style={styles.intro}>Les téléphones et navigateurs où ton compte Saturn est ouvert.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!sessions && !error ? <Loading /> : null}
      {sessions && (
        <View style={styles.card}>
          {sessions.map((s, i) => {
            const d = deviceName(s.userAgent);
            return (
              <View key={s.id} style={[styles.row, i < sessions.length - 1 && styles.rowBorder]}>
                <Icon name={d.icon} size={22} color={Colors.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{d.label}</Text>
                  <Text style={styles.sub}>
                    {s.current ? 'Cet appareil' : `Actif le ${lastActive(s.updatedAt)}`}
                    {s.ipAddress ? ` · ${s.ipAddress}` : ''}
                  </Text>
                </View>
                {!s.current && (
                  <Pressable onPress={() => revoke(s)} hitSlop={8} accessibilityLabel="Déconnecter cet appareil">
                    <Icon name="close-circle-outline" size={22} color={Colors.error} />
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      )}
      {sessions && sessions.length > 1 && (
        <Button title="Déconnecter les autres appareils" variant="danger" onPress={revokeOthers} loading={busy} />
      )}
    </ScrollView>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 16 },
  intro: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted, lineHeight: 20 },
  error: { color: Colors.error, fontSize: 14, fontFamily: Fonts.regular },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border2 },
  label: { fontSize: 16, fontFamily: Fonts.regular, color: Colors.text },
  sub: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint, marginTop: 2 },
}));
