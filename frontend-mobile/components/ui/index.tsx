import { forwardRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Icon, type IconName } from '@/components/ui/icon';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';

type ButtonProps = Omit<PressableProps, 'style'> & {
  title: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
};

export function Button({ title, variant = 'primary', loading, icon, style, small, disabled, ...rest }: ButtonProps) {
  const v = buttonVariants()[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: v.bg, borderColor: v.border },
        // Bouton principal : dégradé d'une seule teinte (accent → accent plus foncé)
        variant === 'primary' && { backgroundImage: `linear-gradient(135deg, ${Colors.primary}, ${Colors.secondary})` },
        (disabled || loading) && { opacity: 0.55 },
        pressed && { opacity: 0.8 },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon && <Icon name={icon} size={small ? 16 : 18} color={v.fg} />}
          {/* Texte d'un bouton : toujours sur une seule ligne */}
          <Text numberOfLines={1} style={[styles.buttonText, small && { fontSize: 14, fontFamily: Fonts.regular }, { color: v.fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

// Fonction : les couleurs suivent le thème en cours
const buttonVariants = () => ({
  primary: { bg: Colors.primary, fg: Colors.white, border: Colors.primary },
  secondary: { bg: Colors.surface, fg: Colors.primaryText, border: Colors.border2 },
  ghost: { bg: 'transparent', fg: Colors.muted, border: 'transparent' },
  danger: { bg: Colors.surface, fg: Colors.error, border: Colors.border2 },
});

type FieldProps = TextInputProps & { label?: string; error?: string | null };

export const TextField = forwardRef<TextInputInstance, FieldProps>(function TextField({ label, error, style, secureTextEntry, ...rest }, ref) {
  // Champ mot de passe : un œil à droite permet d'afficher ce qu'on tape
  const [visible, setVisible] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label && <Text style={styles.label} numberOfLines={1}>{label}</Text>}
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          ref={ref}
          placeholderTextColor={Colors.faint}
          secureTextEntry={secureTextEntry && !visible}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          // Le lecteur d'écran annonce aussi ce qui ne va pas dans le champ
          accessibilityHint={error || rest.accessibilityHint}
          style={[styles.input, secureTextEntry ? { paddingRight: 48 } : null, error ? { borderColor: Colors.error, borderWidth: 1.5 } : null, style]}
          {...rest}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setVisible((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            hitSlop={8}
            style={({ pressed }) => [styles.eye, pressed && { opacity: 0.6 }]}
          >
            <Icon name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={Colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {/* Ce qui ne va pas, et comment le corriger, juste sous le champ */}
      {error ? (
        <View style={styles.fieldError} accessibilityLiveRegion="polite">
          <Icon name="alert-circle-outline" size={15} color={Colors.error} style={{ marginTop: 1 }} />
          <Text style={[styles.error, { flex: 1 }]}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
});

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <Text style={[styles.error, { textAlign: 'center' }]}>{children}</Text>;
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={30} color={Colors.primaryText} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {text && <Text style={styles.emptyText}>{text}</Text>}
      {action}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={Colors.primaryText} size="large" />
    </View>
  );
}

export function Badge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

/** Onglets segmentés (Amis / Demandes / Ajouter…). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; badge?: number }[];
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, active && { color: Colors.text, fontFamily: Fonts.bold }]}>{o.label}</Text>
            {!!o.badge && <Badge count={o.badge} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = themedStyles(() => ({
  button: {
    minHeight: 50,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonSmall: { minHeight: 40, paddingHorizontal: 16, borderRadius: Radius.md },
  buttonText: { fontSize: 16, fontFamily: Fonts.bold, flexShrink: 1 },
  fieldError: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  label: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.muted },
  input: {
    minHeight: 50,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border2,
    backgroundColor: Colors.surface,
    paddingHorizontal: 14,
    fontSize: 16, fontFamily: Fonts.regular,
    color: Colors.text,
  },
  eye: { position: 'absolute', right: 6, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  error: { color: Colors.error, fontSize: 13, fontFamily: Fonts.regular },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text, textAlign: 'center' },
  emptyText: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center', lineHeight: 20 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 11, fontFamily: Fonts.bold },
  segmented: {
    flexDirection: 'row',
    backgroundColor: Colors.sidebar,
    borderRadius: Radius.md,
    padding: 5,
    gap: 6,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: Radius.sm + 2,
  },
  segmentActive: { backgroundColor: Colors.surface },
  segmentText: { fontSize: 14, color: Colors.muted, fontFamily: Fonts.medium },
}));
