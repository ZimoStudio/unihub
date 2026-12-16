import { ErrorState } from "@/components/ErrorState";
import { SearchBar } from "@/components/SearchBar";
import { Skeleton } from "@/components/Skeleton";
import { theme } from "@/constants/appTheme";
import { resolveCategoryIcon } from "@/lib/category-icon";
import { getAuthErrorMessage } from "@/lib/errors";
import { Category, fetchCategories, fetchCategoryCounts } from "@/lib/listings";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Tile = {
  id: number | null;
  name: string;
  icon: string | null;
  count: number | null;
};

export default function Categories() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [counts, setCounts] = useState<Record<number, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    try {
      const [c, n] = await Promise.all([
        fetchCategories(),
        fetchCategoryCounts().catch(() => null), // bilangan tak kritikal
      ]);
      setCategories(c);
      setCounts(n);
      setError(null);
    } catch (e) {
      setError(getAuthErrorMessage(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  const onRetry = () => {
    setLoading(true);
    load().finally(() => setLoading(false));
  };

  const total = counts
    ? Object.values(counts).reduce((a, b) => a + b, 0)
    : null;
  const tiles: Tile[] = [
    { id: null, name: "All listings", icon: "apps-outline", count: total },
    ...categories.map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon,
      count: counts ? (counts[c.id] ?? 0) : null,
    })),
  ];

  const openTile = (t: Tile) => {
    if (t.id === null) {
      router.push("/browse" as never);
      return;
    }

    router.push({
      pathname: "/browse" as never,
      params: {
        categoryId: String(t.id),
        title: t.name,
      },
    });
  };

  const submitSearch = () => {
    const q = search.trim();

    if (q) {
      router.push({
        pathname: "/browse" as never,
        params: { q },
      });
    }
  };

  const header = (
    <View style={styles.header}>
      <Text style={styles.title}>Categories</Text>
      <SearchBar
        value={search}
        onChangeText={setSearch}
        onSubmit={submitSearch}
        placeholder="Search all listings"
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <FlatList
        data={loading ? [] : error ? [] : tiles}
        keyExtractor={(t) => String(t.id)}
        numColumns={2}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <View style={styles.cell}>
            <Pressable
              onPress={() => openTile(item)}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}${item.count !== null ? `, ${item.count} items` : ""}`}
              style={({ pressed }) => [
                styles.tile,
                pressed && { opacity: 0.85 },
              ]}
            >
              <View style={styles.iconWrap}>
                <Ionicons
                  name={resolveCategoryIcon(item.name, item.icon)}
                  size={26}
                  color={theme.colors.primary}
                />
              </View>
              <Text style={styles.name} numberOfLines={1}>
                {item.name}
              </Text>
              {item.count !== null && (
                <Text style={styles.count}>
                  {item.count} {item.count === 1 ? "item" : "items"}
                </Text>
              )}
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          loading ? (
            <View style={styles.skeletons}>
              {Array.from({ length: 6 }, (_, i) => (
                <View key={i} style={styles.cell}>
                  <Skeleton height={124} radius={theme.radius.md} />
                </View>
              ))}
            </View>
          ) : error ? (
            <ErrorState message={error} onRetry={onRetry} />
          ) : undefined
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
  header: {
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.lg,
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  cell: {
    width: "50%",
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: theme.spacing.md,
  },
  skeletons: { flexDirection: "row", flexWrap: "wrap" },
  tile: {
    gap: theme.spacing.sm,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primarySoft,
  },
  name: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  count: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
});
