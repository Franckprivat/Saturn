import { useMemo, useState } from 'react';
import { LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, UIManager, View } from 'react-native';
import { Stack, router, type Href } from 'expo-router';
import { Icon, type IconName } from '@/components/ui/icon';
import { EmptyState } from '@/components/ui';
import { Colors, Radius, themedStyles } from '@/constants/theme';

// Android ancienne architecture : LayoutAnimation doit être activé à la main
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface Faq {
  id: string;
  question: string;
  answer: string;
  /** Raccourci vers l'écran qui fait ce que la réponse décrit */
  link?: { label: string; href: Href };
}

interface Topic {
  title: string;
  icon: IconName;
  items: Faq[];
}

/**
 * Questions fréquentes, rangées par thème. Les réponses décrivent ce que
 * l'appli fait vraiment aujourd'hui : à relire quand une fonction change.
 */
const TOPICS: Topic[] = [
  {
    title: 'Amis et discussions',
    icon: 'chatbubbles-outline',
    items: [
      {
        id: 'ami',
        question: 'Comment ajouter un ami ?',
        answer:
          "Onglet Amis, puis Ajouter : tape son pseudo ou son adresse e-mail exacte. La personne reçoit une demande à accepter dans son onglet Amis. Tu peux aussi scanner son code QR depuis Profil, puis Partager.",
        link: { label: 'Ajouter un ami', href: '/friends' },
      },
      {
        id: 'message',
        question: 'Comment modifier ou supprimer un message ?',
        answer: 'Appuie longuement sur un de tes messages : tu peux y répondre, le copier, le modifier ou le supprimer.',
      },
      {
        id: 'groupe',
        question: 'Comment créer un groupe ?',
        answer:
          "Dans l'onglet Discussions, touche le bouton à côté de la recherche, puis « Nouveau groupe ». Choisis tes amis et donne un nom au groupe.",
        link: { label: 'Nouveau groupe', href: '/new-group' },
      },
    ],
  },
  {
    title: 'Communautés',
    icon: 'tent-outline',
    items: [
      {
        id: 'rejoindre',
        question: 'Comment rejoindre une communauté ?',
        answer: "Onglet Communautés, puis Rejoindre : colle le lien ou le code d'invitation qu'on t'a envoyé.",
        link: { label: 'Mes communautés', href: '/communities' },
      },
      {
        id: 'creer',
        question: 'Comment créer une communauté ?',
        answer:
          "Onglet Communautés, puis Créer : donne-lui un nom. Tu pourras ensuite ajouter des salons et inviter du monde avec un lien.",
      },
    ],
  },
  {
    title: 'Appels et notifications',
    icon: 'call-outline',
    items: [
      {
        id: 'appels',
        question: "Puis-je passer des appels depuis l'appli ?",
        answer:
          "Oui : touche le téléphone ou la caméra en haut d'une discussion. Il faut l'appli Saturn installée, les appels ne marchent pas dans Expo Go. Les salons vocaux des communautés restent sur le site pour l'instant.",
        link: { label: "Journal d'appels", href: '/calls' },
      },
      {
        id: 'notifs',
        question: 'Pourquoi je ne reçois pas de notification ?',
        answer:
          "L'appli mobile ne t'envoie pas encore de notification quand elle est fermée. Quand elle est ouverte, les messages et les demandes d'amis arrivent en direct.",
        link: { label: 'Voir les notifications', href: '/settings/notifications' },
      },
    ],
  },
  {
    title: 'Compte et sécurité',
    icon: 'shield-checkmark-outline',
    items: [
      {
        id: 'photo',
        question: 'Comment changer ma photo ou mon pseudo ?',
        answer: 'Onglet Profil, puis Modifier : touche ta photo pour la changer, modifie ton pseudo ou ta bio, puis Enregistrer.',
        link: { label: 'Modifier le profil', href: '/settings/edit-profile' },
      },
      {
        id: 'partager',
        question: 'Comment partager mon profil ?',
        answer:
          "Onglet Profil, puis Partager : montre ton code QR, envoie ton lien dans une discussion ou enregistre l'image.",
        link: { label: 'Partager mon profil', href: '/share-profile' },
      },
      {
        id: 'appareils',
        question: 'Comment déconnecter un autre appareil ?',
        answer:
          "Paramètres, puis Appareils connectés : tu vois où ton compte est ouvert et tu peux fermer une session que tu ne reconnais pas.",
        link: { label: 'Appareils connectés', href: '/settings/devices' },
      },
    ],
  },
];

/** Compare sans accents ni majuscules : « reseau » trouve « réseau ». */
function normalize(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function FaqItem({ item, open, last, onToggle }: { item: Faq; open: boolean; last: boolean; onToggle: () => void }) {
  return (
    <View style={[styles.item, !last && styles.itemBorder]}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.question, pressed && { backgroundColor: Colors.hover }]}
      >
        <Text style={[styles.questionText, open && { color: Colors.primaryText }]}>{item.question}</Text>
        <View style={[styles.chevron, open && styles.chevronOpen]}>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={16} color={open ? Colors.primary : Colors.muted} />
        </View>
      </Pressable>
      {open && (
        <View style={styles.answer}>
          <Text style={styles.answerText}>{item.answer}</Text>
          {item.link && (
            <Pressable
              onPress={() => router.push(item.link!.href)}
              accessibilityRole="link"
              style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.linkText}>{item.link.label}</Text>
              <Icon name="arrow-forward" size={15} color={Colors.primaryText} />
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

export default function FaqScreen() {
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const topics = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return TOPICS;
    return TOPICS.map((t) => ({
      ...t,
      items: t.items.filter((i) => normalize(`${i.question} ${i.answer}`).includes(q)),
    })).filter((t) => t.items.length > 0);
  }, [query]);

  const toggle = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(180, 'easeInEaseOut', 'opacity'));
    setOpenId((cur) => (cur === id ? null : id));
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Questions fréquentes' }} />

      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <Icon name="help-circle-outline" size={26} color={Colors.primaryText} />
        </View>
        <Text style={styles.heroTitle}>Comment peut-on t&apos;aider ?</Text>
        <Text style={styles.heroText}>Les réponses aux questions qu&apos;on nous pose le plus souvent.</Text>
        <View style={styles.search}>
          <Icon name="search" size={18} color={Colors.faint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Rechercher une question"
            placeholderTextColor={Colors.faint}
            style={styles.searchInput}
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
          />
          {query.length > 0 && Platform.OS !== 'ios' && (
            <Pressable onPress={() => setQuery('')} accessibilityLabel="Effacer la recherche" hitSlop={8}>
              <Icon name="close-circle" size={18} color={Colors.faint} />
            </Pressable>
          )}
        </View>
      </View>

      {topics.length === 0 ? (
        <EmptyState icon="search" title="Aucune réponse trouvée" text="Essaie avec un autre mot, comme « ami » ou « appel »." />
      ) : (
        topics.map((t) => (
          <View key={t.title} style={styles.topic}>
            <View style={styles.topicHeader}>
              <Icon name={t.icon} size={16} color={Colors.muted} />
              <Text style={styles.topicTitle}>{t.title}</Text>
            </View>
            <View style={styles.card}>
              {t.items.map((item, i) => (
                <FaqItem
                  key={item.id}
                  item={item}
                  open={openId === item.id || (query.trim().length > 0 && t.items.length === 1 && topics.length === 1)}
                  last={i === t.items.length - 1}
                  onToggle={() => toggle(item.id)}
                />
              ))}
            </View>
          </View>
        ))
      )}

      <View style={styles.help}>
        <Icon name="chatbox-ellipses-outline" size={22} color={Colors.primaryText} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.helpTitle}>Pas trouvé ta réponse ?</Text>
          <Text style={styles.helpText}>
            Le site Saturn a les mêmes fonctions et quelques-unes en plus, comme les salons vocaux.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = themedStyles(() => ({
  page: { padding: 16, gap: 24, paddingBottom: 40 },
  hero: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    padding: 20,
    gap: 6,
  },
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  heroTitle: { fontSize: 22, fontWeight: '700', color: Colors.text },
  heroText: { fontSize: 15, lineHeight: 21, color: Colors.muted, marginBottom: 10 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.bg,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border2,
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: { flex: 1, fontSize: 15, color: Colors.text },
  topic: { gap: 8 },
  topicHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6 },
  topicTitle: { fontSize: 13, fontWeight: '600', color: Colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    overflow: 'hidden',
  },
  item: {},
  itemBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border2 },
  question: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16, paddingLeft: 18, paddingRight: 14 },
  questionText: { flex: 1, fontSize: 16, fontWeight: '600', lineHeight: 22, color: Colors.text },
  chevron: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: Colors.hover,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronOpen: { backgroundColor: Colors.primarySoft },
  answer: { paddingLeft: 18, paddingRight: 18, paddingBottom: 18, gap: 12 },
  answerText: { fontSize: 15, lineHeight: 22, color: Colors.muted },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  linkText: { fontSize: 15, fontWeight: '600', color: Colors.primaryText },
  help: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderRadius: Radius.xl,
    backgroundColor: Colors.primarySoft,
  },
  helpTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  helpText: { fontSize: 14, lineHeight: 20, color: Colors.muted },
}));
