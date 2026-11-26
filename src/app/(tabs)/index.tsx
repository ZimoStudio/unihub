import { ListingCard } from "@/components/ListingCard";
import { Logo } from "@/components/Logo";
import { theme } from "@/constants/appTheme";
import { getAuthErrorMessage } from "@/lib/errors";
import { Category, fetchCategories, fetchListings } from "@/lib/listings";
import { toast } from "@/lib/toast";
import { Listing } from "@/types/listing";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Home() {
  const router = useRouter();
  const [items, setItems] = useState<Listing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch((e) => toast.error(getAuthErrorMessage(e)));
  }, []);

  const load = useCallback(async () => {
    try {
      setItems(await fetchListings({ search: debounced, categoryId }));
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  }, [debounced, categoryId]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const filtered = !!debounced || !!categoryId;
  const tabs = [
    { id: null as number | null, name: "All" },
    ...categories.map((c) => ({ id: c.id as number | null, name: c.name })),
  ];

  const Header = (
    <View style={styles.headerWrap}>
      <View style={styles.top}>
        <Logo size={30} />
      </View>

      <View style={styles.search}>
        <TextInput
          placeholder="Search items..."
          placeholderTextColor={theme.colors.disabled}
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
        />
        {!!search && (
          <Pressable onPress={() => setSearch("")} hitSlop={8}>
            <Text style={styles.clear}>Clear</Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        {tabs.map((t) => {
          const active = categoryId === t.id;
          return (
            <Pressable
              key={String(t.id)}
              onPress={() => setCategoryId(t.id)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {t.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.sectionRow}>
        <Text style={styles.section}>{filtered ? "Results" : "Latest"}</Text>
        <View style={styles.rule} />
        <Text style={styles.count}>{items.length}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.text} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          numColumns={2}
          columnWrapperStyle={{
            gap: theme.spacing.lg,
            paddingHorizontal: theme.spacing.lg,
          }}
          contentContainerStyle={{
            paddingBottom: theme.spacing.xxl,
            gap: theme.spacing.xl,
            flexGrow: 1,
          }}
          refreshing={refreshing}
          onRefresh={onRefresh}
          ListHeaderComponent={Header}
          renderItem={({ item }) => (
            <ListingCard
              item={item}
              onPress={() =>
                router.push({
                  pathname: "/listing/[id]",
                  params: { id: item.id },
                })
              }
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>
                {filtered ? "No Results." : "The board is empty."}
              </Text>
              <Text style={styles.emptyText}>
                {filtered
                  ? "Try a different keyword or category."
                  : "Post your first item from the Sell tab."}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  headerWrap: { gap: theme.spacing.lg, paddingBottom: theme.spacing.lg },
  top: { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md },
  search: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    height: 48,
    borderRadius: theme.radius.md,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  searchInput: {
    flex: 1,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  clear: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 12,
    color: theme.colors.primary,
  },
  tabs: { paddingHorizontal: theme.spacing.lg, gap: theme.spacing.xl },
  tab: {
    paddingVertical: 6,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabActive: { borderBottomColor: theme.colors.primary },
  tabText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 15,
    color: theme.colors.textMuted,
  },
  tabTextActive: { color: theme.colors.text },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: theme.spacing.lg,
  },
  section: {
    fontFamily: theme.fonts.heading,
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: theme.colors.text,
  },
  rule: { flex: 1, height: 1, backgroundColor: theme.colors.border },
  count: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  empty: { paddingTop: 56, paddingHorizontal: theme.spacing.xl, gap: 4 },
  emptyTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  emptyText: { fontFamily: theme.fonts.body, color: theme.colors.textMuted },
});
