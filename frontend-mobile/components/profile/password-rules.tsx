import { Text, View } from 'react-native';
import { Icon } from '@/components/ui/icon';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { passwordRules } from '@/lib/credential-rules';

/** Règles du mot de passe, cochées au fur et à mesure de la saisie. */
export function PasswordRules({ password }: { password: string }) {
  return (
    <View style={styles.list} accessibilityLabel="Règles du mot de passe">
      {passwordRules(password).map((rule) => (
        <View
          key={rule.label}
          style={styles.item}
          accessible
          accessibilityLabel={`${rule.label} : ${rule.ok ? 'respectée' : 'manquante'}`}
        >
          <Icon
            name={rule.ok ? 'checkmark-circle' : 'ellipse-outline'}
            size={14}
            color={rule.ok ? Colors.success : Colors.faint}
          />
          <Text style={[styles.label, rule.ok && { color: Colors.success }]}>{rule.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = themedStyles(() => ({
  list: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 14, marginTop: -4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  label: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted },
}));
