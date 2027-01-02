import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui/icon';
import * as Haptics from 'expo-haptics';
import { FluentEmoji } from '@/components/emoji/fluent-emoji';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { EMOJI_GROUPS } from '@/lib/emoji/catalog';
import { addRecentEmoji, loadRecentEmojis } from '@/lib/emoji/recents';
import { normalizeSearch } from '@/lib/emoji/fluent';

const COLUMNS = 8;

interface PickerProps {
  onSelect: (emoji: string) => void;
  /** Hauteur de la grille */
  height?: number;
}

/**
 * Sélecteur d'émojis Fluent : récents, catégories et recherche en français.
 * Seules les images de la catégorie affichée sont chargées.
 */
export function EmojiPicker({ onSelect, height = 300 }: PickerProps) {
  const { width } = useWindowDimensions();
  const [recents, setRecents] = useState<string[]>([]);
  const [tab, setTab] = useState<string>(EMOJI_GROUPS[0].key);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let alive = true;
    loadRecentEmojis().then((list) => {
      if (!alive) return;
      setRecents(list);
      if (list.length) setTab('recent');
    });
    return () => { alive = false; };
  }, []);

  const query = normalizeSearch(search);
  const results = useMemo(() => {
    if (!query) return null;
    const words = query.split(/\s+/);
    const out: string[] = [];
    for (const g of EMOJI_GROUPS) {
      for (const [e, , keywords] of g.emojis) {
        if (e === search.trim() || words.every((w) => keywords.includes(w))) out.push(e);
        if (out.length >= 160) return out;
      }
    }
    return out;
  }, [query, search]);

  const group = EMOJI_GROUPS.find((g) => g.key === tab);
  const shown = results ?? (tab === 'recent' ? recents : group?.emojis.map(([e]) => e) ?? []);
  const title = results ? 'Résultats' : tab === 'recent' ? 'Récents' : group?.label ?? '';
  const cell = Math.floor((Math.min(width, 520) - 16) / COLUMNS);

  const choose = (emoji: string) => {
    Haptics.selectionAsync().catch(() => {});
    setRecents(addRecentEmoji(emoji));
    onSelect(emoji);
  };

  return (
    <View>
      <View style={styles.search}>
        <Icon name="search" size={17} color={Colors.faint} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher : cœur, rire, chat…"
          placeholderTextColor={Colors.faint}
          style={styles.searchInput}
          autoCorrect={false}
          returnKeyType="search"
        />
        {!!search && (
          <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityLabel="Effacer la recherche">
            <Icon name="close-circle" size={18} color={Colors.faint} />
          </Pressable>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        <Tab active={!results && tab === 'recent'} label="Récents" onPress={() => { setSearch(''); setTab('recent'); }}>
          <Icon name="time-outline" size={21} color={Colors.muted} />
        </Tab>
        {EMOJI_GROUPS.map((g) => (
          <Tab key={g.key} active={!results && tab === g.key} label={g.label} onPress={() => { setSearch(''); setTab(g.key); }}>
            <FluentEmoji emoji={g.icon} size={22} />
          </Tab>
        ))}
      </ScrollView>

      <Text style={styles.title}>{title}</Text>
      <FlatList
        key={results ? 'search' : tab}
        data={shown}
        keyExtractor={(e) => e}
        numColumns={COLUMNS}
        style={{ height }}
        contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 8 }}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={COLUMNS * 7}
        windowSize={5}
        removeClippedSubviews
        getItemLayout={(_, index) => ({ length: cell, offset: cell * Math.floor(index / COLUMNS), index })}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {results ? 'Aucun émoji trouvé' : 'Les émojis que vous utilisez apparaîtront ici.'}
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => choose(item)}
            style={({ pressed }) => [
              { width: cell, height: cell, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
              pressed && { backgroundColor: Colors.hover, transform: [{ scale: 0.9 }] },
            ]}
            accessibilityLabel={item}
          >
            <FluentEmoji emoji={item} size={Math.min(34, cell - 10)} />
          </Pressable>
        )}
      />
    </View>
  );
}

function Tab({ active, label, onPress, children }: {
  active: boolean; label: string; onPress: () => void; children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[styles.tab, active && styles.tabActive]}
    >
      <View style={{ opacity: active ? 1 : 0.55 }}>{children}</View>
    </Pressable>
  );
}

/** Le sélecteur dans une feuille qui monte du bas (saisie d'un message). */
export function EmojiSheet({ visible, onClose, onSelect }: {
  visible: boolean; onClose: () => void; onSelect: (emoji: string) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]} onPress={() => {}}>
          <View style={styles.handle} />
          <EmojiPicker onSelect={onSelect} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = themedStyles(() => ({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 12,
    marginBottom: 6,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.sidebar,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  searchInput: { flex: 1, fontSize: 15, fontFamily: Fonts.regular, color: Colors.text, paddingVertical: 0 },
  tabs: { paddingHorizontal: 8, gap: 2, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border2 },
  tab: { width: 42, height: 40, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: Colors.primary },
  title: {
    fontSize: 11,
    fontFamily: Fonts.bold,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: Colors.faint,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 4,
  },
  empty: { textAlign: 'center', color: Colors.faint, fontSize: 13, fontFamily: Fonts.regular, paddingVertical: 40 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingTop: 8,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border2, marginBottom: 10 },
}));
