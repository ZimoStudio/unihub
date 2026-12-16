import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { ListingCard, ListingCardSkeleton } from "@/components/ListingCard";
import { theme } from "@/constants/appTheme";
import { useSaved } from "@/context/SavedContext";
import { getAuthErrorMessage } from "@/lib/errors";
import { fetchFavorites } from "@/lib/saved";
import { toast } from "@/lib/toast";
import { Listing } from "@/types/listing";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Row = Listing | { id: string; skeleton: true };

const SKELETON_ROWS: Row[] = Array.from({ length: 4 }, (_, i) => ({
  id: `skeleton-${i}`,
  skeleton: true as const,
}));

export default function Wishlist() {
  const router = useRouter();
  const { favoriteIds } = useSaved();
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<string | null> => {
    try {
      setItems(await fetchFavorites());
      setError(null);
      return null;
    } catch (e) {
      const message = getAuthErrorMessage(e);
      setError(message);
      return message;
    }
  }, []);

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

  // Hilang serta-merta bila hati dibatalkan, tanpa menunggu muat semula
  const visible = items.filter((i) => favoriteIds.has(i.id));

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <FlatList
        data={loading ? SKELETON_ROWS : visible}
        keyExtractor={(i) => i.id}
        numColumns={2}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Wishlist</Text>
            {!loading && (
              <Text style={styles.count}>{visible.length} saved</Text>
            )}
          </View>
        }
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
          ) : (
            <EmptyState
              icon="heart-outline"
              title="No saved items yet"
              message="Tap the heart on any listing to save it here."
              actionLabel="Browse listings"
              onAction={() => router.push("/")}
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
  cell: {
    width: "50%",
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: theme.spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.lg,
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  count: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
});
