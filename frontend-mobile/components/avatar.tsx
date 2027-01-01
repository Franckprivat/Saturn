import { useState } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { avatarColors, mediaUrl } from '@/lib/media';
import { Colors, Fonts, themedStyles } from '@/constants/theme';

interface Props {
  user?: { nickname?: string | null; email?: string | null; image?: string | null; avatarColor?: string | null } | null;
  /** Nom de repli (groupe, communauté) quand il n'y a pas d'utilisateur */
  name?: string | null;
  image?: string | null;
  size?: number;
  online?: boolean;
  /**
   * Anneau façon avatar daisyUI (ring + ring-offset) : `accent` pour l'avatar
   * mis en avant (profil), `soft` pour les listes et messages, `none` sans.
   * Par défaut selon la taille. L'avatar garde sa taille totale.
   */
  ring?: 'accent' | 'soft' | 'none';
}

/** Disque beige derrière une image (DiceBear transparent, photo détourée) :
 *  plus chaud que le fond de page, il met l'avatar en relief. Même teinte que le site. */
export const AVATAR_BACKDROP = { color: '#EDDDC0', gradient: 'linear-gradient(135deg, #F4E8D2, #E6D2AE)' };

/** Avatar : image si disponible (sur disque beige), sinon initiale sur fond coloré. Toujours rond. */
export function Avatar({ user, name, image, size = 44, online, ring }: Props) {
  const [failed, setFailed] = useState(false);
  const label = user?.nickname || user?.email || name || '?';
  const initial = label.trim().charAt(0).toUpperCase() || '?';
  const src = !failed ? mediaUrl(image ?? user?.image) : undefined;
  const [c1, c2] = avatarColors(user?.avatarColor);
  const dot = Math.max(10, Math.round(size * 0.28));
  const kind = ring ?? (size >= 80 ? 'accent' : size >= 28 ? 'soft' : 'none');
  const ringWidth = kind === 'none' ? 0 : size >= 80 ? 2.5 : 1.5;
  const gap = kind === 'none' ? 0 : size >= 80 ? 3 : 2;
  const inner = size - 2 * (ringWidth + gap);

  return (
    <View style={{ width: size, height: size }}>
      <View
        style={[
          styles.ring,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: ringWidth,
            borderColor: kind === 'accent' ? Colors.primary : Colors.primarySoft,
          },
        ]}
      >
        <View
          style={[
            styles.circle,
            {
              width: inner,
              height: inner,
              borderRadius: inner / 2,
              backgroundColor: src ? AVATAR_BACKDROP.color : user ? c1 : Colors.secondary,
            },
            src && { backgroundImage: AVATAR_BACKDROP.gradient },
            // Dégradé comme sur le site (bg-gradient-to-br)
            user && !src && c1 !== c2 && { backgroundImage: `linear-gradient(135deg, ${c1}, ${c2})` },
          ]}
        >
          {src ? (
            <Image
              source={{ uri: src }}
              style={{ width: inner, height: inner }}
              contentFit="cover"
              transition={150}
              onError={() => setFailed(true)}
            />
          ) : (
            <Text style={[styles.initial, { fontSize: inner * 0.4 }]}>{initial}</Text>
          )}
        </View>
      </View>
      {online !== undefined && (
        <View
          style={[
            styles.dot,
            {
              width: dot,
              height: dot,
              borderRadius: dot / 2,
              backgroundColor: online ? Colors.online : Colors.offline,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = themedStyles(() => ({
  ring: { alignItems: 'center', justifyContent: 'center' },
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initial: { color: '#fff', fontFamily: Fonts.bold },
  dot: { position: 'absolute', right: 0, bottom: 0, borderWidth: 2, borderColor: Colors.surface },
}));
