import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Camera, Link2 } from 'lucide-react-native';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { extractShareToken } from '@/lib/profile-share';

/** Scanner le QR code d'un ami avec la caméra, ou coller son lien. */
export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState('');
  const [pasted, setPasted] = useState('');
  const done = useRef(false);

  const open = (text: string) => {
    const token = extractShareToken(text);
    if (!token) {
      setError('Ce QR code n’est pas un profil Saturn.');
      return;
    }
    done.current = true;
    router.replace({ pathname: '/u/[token]', params: { token } });
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Scanner un QR code' }} />

      <View style={styles.frame}>
        {permission?.granted ? (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                if (!done.current) open(data);
              }}
            />
            <View style={styles.target} pointerEvents="none" />
          </>
        ) : (
          <View style={styles.placeholder}>
            <Camera size={34} color="#fff" />
            <Text style={styles.placeholderText}>
              {permission && !permission.canAskAgain
                ? 'L’accès à la caméra est refusé. Autorise-le dans les réglages du téléphone.'
                : 'Saturn a besoin de la caméra pour lire le QR code de ton ami.'}
            </Text>
            <Pressable
              style={styles.allow}
              onPress={() => (permission && !permission.canAskAgain ? Linking.openSettings() : requestPermission())}
            >
              <Text style={styles.allowText}>
                {permission && !permission.canAskAgain ? 'Ouvrir les réglages' : 'Autoriser la caméra'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : <Text style={styles.hint}>Place le QR code dans le cadre.</Text>}

      <View style={styles.pasteRow}>
        <View style={styles.input}>
          <Link2 size={16} color={Colors.muted} />
          <TextInput
            value={pasted}
            onChangeText={(t) => {
              setPasted(t);
              setError('');
            }}
            placeholder="Ou colle un lien de profil"
            placeholderTextColor={Colors.faint}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.inputText}
            onSubmitEditing={() => open(pasted)}
          />
        </View>
        <Pressable
          style={[styles.openBtn, !pasted.trim() && { opacity: 0.5 }]}
          disabled={!pasted.trim()}
          onPress={() => open(pasted)}
        >
          <Text style={styles.allowText}>Ouvrir</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  container: { flex: 1, padding: 16, gap: 14, backgroundColor: Colors.bg },
  frame: { aspectRatio: 1, width: '100%', borderRadius: Radius.xl, overflow: 'hidden', backgroundColor: '#111' },
  target: {
    position: 'absolute',
    top: '15%',
    left: '15%',
    right: '15%',
    bottom: '15%',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.9)',
    borderRadius: 24,
  },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28 },
  placeholderText: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontFamily: Fonts.regular, textAlign: 'center', lineHeight: 20 },
  allow: { backgroundColor: Colors.primary, borderRadius: Radius.full, paddingHorizontal: 18, paddingVertical: 10 },
  allowText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 14 },
  hint: { textAlign: 'center', color: Colors.muted, fontSize: 14, fontFamily: Fonts.regular },
  error: { textAlign: 'center', color: Colors.error, fontSize: 14, fontFamily: Fonts.regular },
  pasteRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    paddingHorizontal: 12,
  },
  inputText: { flex: 1, paddingVertical: 12, fontSize: 15, fontFamily: Fonts.regular, color: Colors.text },
  openBtn: { backgroundColor: Colors.primary, borderRadius: Radius.lg, paddingHorizontal: 16, justifyContent: 'center' },
}));
