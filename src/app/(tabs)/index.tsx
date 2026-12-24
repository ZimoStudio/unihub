import { BrandMark } from "@/components/BrandMark";
import { CartButton } from "@/components/CartButton";
import { CategoryItem } from "@/components/CategoryItem";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { FeatureStrip } from "@/components/FeatureStrip";
import { ListingCard, ListingCardSkeleton } from "@/components/ListingCard";
import { BannerSlide, PromoBanner } from "@/components/PromoBanner";
import { SearchBar } from "@/components/SearchBar";
import { theme } from "@/constants/appTheme";
import { features } from "@/constants/features";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import {
  Category,
  fetchCategories,
  fetchListings,
  fetchMyProfile,
} from "@/lib/listings";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { Listing } from "@/types/listing";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type SellerBadge = {
  id: string;
  name: string;
  description: string | null;
};

type Row = Listing | { id: string; skeleton: true };

const SKELETON_ROWS: Row[] = Array.from({ length: 6 }, (_, i) => ({
  id: `skeleton-${i}`,
  skeleton: true as const,
}));

export default function Home() {
  const router = useRouter();
  const { isReadOnly } = useAuth();
  const [items, setItems] = useState<Listing[]>([]);
  const [sellerBadges, setSellerBadges] = useState<
    Record<string, SellerBadge[]>
  >({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch((e) => toast.error(getAuthErrorMessage(e)));
    fetchMyProfile()
      .then((p) => setVerified(p.is_student_verified))
      .catch(() => {});
  }, []);

  // Pulang mesej ralat, atau null jika berjaya
  const load = useCallback(async (): Promise<string | null> => {
    try {
      const listings = await fetchListings({
        search: debounced,
        categoryId,
      });

      setItems(listings);
      setError(null);

      const sellerIds = [...new Set(listings.map((item) => item.seller_id))];

      if (sellerIds.length === 0) {
        setSellerBadges({});
        return null;
      }

      const { data, error: badgeError } = await supabase
        .from("seller_badge_applications")
        .select(
          `
        seller_id,
        badge:seller_badges (
          id,
          name,
          description
        )
      `,
        )
        .in("seller_id", sellerIds)
        .eq("status", "approved");

      if (badgeError) {
        console.warn("Failed to load seller badges:", badgeError);
        setSellerBadges({});
        return null;
      }

      const badgeMap: Record<string, SellerBadge[]> = {};

      (data ?? []).forEach((application: any) => {
        const badge = Array.isArray(application.badge)
          ? application.badge[0]
          : application.badge;

        if (!badge) return;

        if (!badgeMap[application.seller_id]) {
          badgeMap[application.seller_id] = [];
        }

        badgeMap[application.seller_id].push(badge);
      });

      setSellerBadges(badgeMap);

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

  const slides: BannerSlide[] = [
    ...(!isReadOnly
      ? [
          {
            id: "sell",
            title: "Sell your pre-loved items",
            subtitle: "Turn old textbooks and gadgets into cash.",
            cta: "Start selling",
            icon: "pricetags" as const,
            onPress: () => router.push("/sell"),
          },
        ]
      : []),
    ...(!isReadOnly && features.studentVerification && verified === false
      ? [
          {
            id: "verify",
            title: "Get your Student badge",
            subtitle: "Verify your university email so buyers can trust you.",
            cta: "Verify now",
            icon: "school" as const,
            onPress: () => router.push("/verify-student"),
          },
        ]
      : []),
    {
      id: "chat",
      title: "Chat before you buy",
      subtitle: "Message sellers in the app. Your phone number stays private.",
      cta: "Open inbox",
      icon: "chatbubbles",
      onPress: () => router.push("/inbox"),
    },
  ];

  const header = (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <BrandMark size={48} />
        <View style={styles.searchWrap}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder="Search textbooks, gadgets..."
          />
        </View>
        <CartButton />
      </View>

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

      {!filtered && <PromoBanner slides={slides} />}
      {!filtered && <FeatureStrip />}

      <View style={styles.sectionRow}>
        <Text style={styles.section}>
          {filtered ? "Results" : "Fresh listings"}
        </Text>
        <View style={styles.sectionRight}>
          {!loading && (
            <Text style={styles.count}>
              {items.length} {items.length === 1 ? "item" : "items"}
            </Text>
          )}
          {!filtered && (
            <Pressable
              onPress={() => router.push("/browse" as never)}
              hitSlop={8}
            >
              <Text style={styles.viewAll}>View all</Text>
            </Pressable>
          )}
        </View>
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
                sellerBadges={sellerBadges[item.seller_id] ?? []}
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
              message={
                isReadOnly
                  ? "There are no listings available yet."
                  : "Be the first to post an item."
              }
              actionLabel={isReadOnly ? undefined : "Post an item"}
              onAction={isReadOnly ? undefined : () => router.push("/sell")}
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
  // Sel 50% tetap: kad ganjil terakhir tak melebar penuh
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
  topRow: { flexDirection: "row", alignItems: "center", gap: theme.spacing.md },
  searchWrap: { flex: 1 },
  categoriesScroll: { marginHorizontal: -theme.spacing.sm },
  categories: { paddingHorizontal: theme.spacing.lg, gap: theme.spacing.sm },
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
  sectionRight: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: theme.spacing.md,
  },
  viewAll: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },
});
