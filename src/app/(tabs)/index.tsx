import { CategoryItem } from "@/components/CategoryItem";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { ListingCard, ListingCardSkeleton } from "@/components/ListingCard";
import { Logo } from "@/components/Logo";
import { SearchBar } from "@/components/SearchBar";
import { theme } from "@/constants/appTheme";
import { getAuthErrorMessage } from "@/lib/errors";
import { Category, fetchCategories, fetchListings } from "@/lib/listings";
import { toast } from "@/lib/toast";
import { Listing } from "@/types/listing";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Row = Listing | { id: string; skeleton: true };

const SKELETON_ROWS: Row[] = Array.from({ length: 6 }, (_, i) => ({
  id: `skeleton-${i}`,
  skeleton: true as const,
}));

export default function Home() {
  const router = useRouter();
  const [items, setItems] = useState<Listing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  // Pulang mesej ralat, atau null jika berjaya
  const load = useCallback(async (): Promise<string | null> => {
    try {
      setItems(await fetchListings({ search: debounced, categoryId }));
      setError(null);
      return null;
    } catch (e) {
      const message = getAuthErrorMessage(e);
      setError(message);
      return message;
    }
  }, [debounced, categoryId]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    const message = await load();
    if (message) toast.error(message);
    setRefreshing(false);
  };

  const onRetry = () => {
    setLoading(true);
    load().finally(() => setLoading(false));
  };

  const clearFilters = () => {
    setSearch("");
    setDebounced("");
    setCategoryId(null);
  };

  const filtered = !!debounced || !!categoryId;
  const tabs = [
    {
      id: null as number | null,
      name: "All",
      icon: "apps-outline" as string | null,
    },
    ...categories.map((c) => ({
      id: c.id as number | null,
      name: c.name,
      icon: c.icon,
    })),
  ];

  const header = (
    <View style={styles.header}>
      <Logo size={30} />
      <SearchBar value={search} onChangeText={setSearch} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoriesScroll}
        contentContainerStyle={styles.categories}
      >
        {tabs.map((t) => (
          <CategoryItem
            key={String(t.id)}
            label={t.name}
            icon={t.icon}
            active={categoryId === t.id}
            onPress={() => setCategoryId(t.id)}
          />
        ))}
      </ScrollView>

      <View style={styles.sectionRow}>
        <Text style={styles.section}>
          {filtered ? "Results" : "Latest listings"}
        </Text>
        {!loading && (
          <Text style={styles.count}>
            {items.length} {items.length === 1 ? "item" : "items"}
          </Text>
        )}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <FlatList
        data={loading ? SKELETON_ROWS : items}
        keyExtractor={(i) => i.id}
        numColumns={2}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <View style={styles.cell}>
            {"skeleton" in item ? (
              <ListingCardSkeleton />
            ) : (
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
          </View>
        )}
        ListEmptyComponent={
          error ? (
            <ErrorState message={error} onRetry={onRetry} />
          ) : filtered ? (
            <EmptyState
              icon="search-outline"
              title="No results"
              message="Try a different keyword or category."
              actionLabel="Clear filters"
              onAction={clearFilters}
            />
          ) : (
            <EmptyState
              icon="pricetags-outline"
              title="No listings yet"
              message="Be the first to post an item."
              actionLabel="Post an item"
              onAction={() => router.push("/sell")}
            />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  list: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: theme.spacing.xxl,
  },
  // Sel 50% tetap: kad ganjil terakhir tak lagi melebar penuh
  cell: {
    width: "50%",
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: theme.spacing.lg,
  },
  header: {
    gap: theme.spacing.lg,
    paddingHorizontal: theme.spacing.sm,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
  },
  categoriesScroll: { marginHorizontal: -theme.spacing.sm },
  categories: { paddingHorizontal: theme.spacing.lg, gap: theme.spacing.md },
  sectionRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  section: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  count: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
});
