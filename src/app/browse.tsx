import { Avatar } from "@/components/Avatar";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { FilterChip } from "@/components/FilterChip";
import {
  CONDITION_OPTIONS,
  ConditionSheet,
  LocationSheet,
  parsePrice,
  PriceSheet,
  SORT_OPTIONS,
  SortSheet,
} from "@/components/FilterSheets";
import { IconButton } from "@/components/IconButton";
import { ListingCard, ListingCardSkeleton } from "@/components/ListingCard";
import { SearchBar } from "@/components/SearchBar";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { getAuthErrorMessage } from "@/lib/errors";
import {
  browseListings,
  Condition,
  fetchLocationSuggestions,
  SortKey,
} from "@/lib/listings";
import { saveSearchHistory } from "@/lib/search-history";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { Listing } from "@/types/listing";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Sheet = "sort" | "price" | "condition" | "location" | null;
type Row = Listing | { id: string; skeleton: true };

type SellerSearchResult = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  is_student_verified: boolean;
  university: string | null;
  shop_name: string | null;
  shop_avatar_url: string | null;
  shop_location: string | null;
};

const SKELETON_ROWS: Row[] = Array.from({ length: 6 }, (_, i) => ({
  id: `skeleton-${i}`,
  skeleton: true as const,
}));

type SellerBadge = {
  id: string;
  name: string;
  description: string | null;
};

async function fetchApprovedSellerBadges(
  sellerIds: string[],
): Promise<Record<string, SellerBadge[]>> {
  if (sellerIds.length === 0) return {};

  const { data, error } = await supabase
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

  if (error) {
    console.warn("Failed to load seller badges:", error);
    return {};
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

  return badgeMap;
}

export default function Browse() {
  const router = useRouter();
  const handleListingPress = useCallback(
    (id: string) => {
      router.push({
        pathname: "/listing/[id]",
        params: { id },
      });
    },
    [router],
  );
  const params = useLocalSearchParams<{
    categoryId?: string;
    title?: string;
    q?: string;
  }>();
  const categoryId = params.categoryId ? Number(params.categoryId) : null;
  const title = params.title ?? (params.q ? "Search" : "All listings");

  const [search, setSearch] = useState(params.q ?? "");
  const [debounced, setDebounced] = useState(params.q ?? "");
  const [sort, setSort] = useState<SortKey>("newest");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [location, setLocation] = useState("");
  const [sheet, setSheet] = useState<Sheet>(null);
  const [suggestions, setSuggestions] = useState<
    { location: string; total: number }[]
  >([]);

  const [items, setItems] = useState<Listing[]>([]);
  const [sellerResults, setSellerResults] = useState<SellerSearchResult[]>([]);
  const [sellerLoading, setSellerLoading] = useState(false);
  const sellerRequestId = useRef(0);
  const [sellerBadges, setSellerBadges] = useState<
    Record<string, SellerBadge[]>
  >({});
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const loadingMoreRef = useRef(false);
  const submitSearch = () => {
    const keyword = search.trim();
    if (!keyword) return;

    setSearch(keyword);
    void saveSearchHistory(keyword);
  };

  const fetchMatchingSellers = useCallback(async (keyword: string) => {
    const requestId = ++sellerRequestId.current;

    setSellerLoading(true);

    try {
      const safeKeyword = keyword.replace(/[%_,()]/g, " ").trim();

      if (!safeKeyword) {
        setSellerResults([]);
        return;
      }

      const selectFields =
        "id, full_name, avatar_url, is_student_verified, university, shop_name, shop_avatar_url, shop_location";

      const [nameResult, shopResult] = await Promise.all([
        supabase
          .from("profiles")
          .select(selectFields)
          .ilike("full_name", `%${safeKeyword}%`)
          .limit(30),

        supabase
          .from("profiles")
          .select(selectFields)
          .ilike("shop_name", `%${safeKeyword}%`)
          .limit(30),
      ]);

      if (nameResult.error) throw nameResult.error;
      if (shopResult.error) throw shopResult.error;

      if (requestId !== sellerRequestId.current) return;

      const profiles = [
        ...(nameResult.data ?? []),
        ...(shopResult.data ?? []),
      ] as SellerSearchResult[];

      const uniqueProfiles = Array.from(
        new Map(profiles.map((profile) => [profile.id, profile])).values(),
      );

      if (uniqueProfiles.length === 0) {
        setSellerResults([]);
        return;
      }

      const sellerIds = uniqueProfiles.map((profile) => profile.id);

      const { data: activeListings, error: listingError } = await supabase
        .from("listings")
        .select("seller_id")
        .in("seller_id", sellerIds)
        .eq("status", "active")
        .is("deleted_at", null);

      if (listingError) throw listingError;

      if (requestId !== sellerRequestId.current) return;

      const activeSellerIds = new Set(
        (activeListings ?? []).map((listing) => listing.seller_id),
      );

      setSellerResults(
        uniqueProfiles.filter((profile) => activeSellerIds.has(profile.id)),
      );
    } catch (error) {
      if (requestId !== sellerRequestId.current) return;

      console.warn("Seller search error:", error);
      setSellerResults([]);
    } finally {
      if (requestId === sellerRequestId.current) {
        setSellerLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (categoryId || !debounced.trim()) {
      sellerRequestId.current += 1;
      return;
    }

    const timeout = setTimeout(() => {
      void fetchMatchingSellers(debounced.trim());
    }, 350);

    return () => clearTimeout(timeout);
  }, [debounced, categoryId, fetchMatchingSellers]);

  useEffect(() => {
    fetchLocationSuggestions()
      .then(setSuggestions)
      .catch(() => {});
  }, []);

  const filters = useMemo(
    () => ({
      search: debounced,
      categoryId,
      sort,
      minPrice: parsePrice(minPrice),
      maxPrice: parsePrice(maxPrice),
      conditions,
      location,
    }),
    [debounced, categoryId, sort, minPrice, maxPrice, conditions, location],
  );

  // Pulang mesej ralat, atau null jika berjaya (atau jika permintaan sudah lapuk)
  const loadFirst = useCallback(async (): Promise<string | null> => {
    setLoading(true);

    const id = ++requestId.current;

    try {
      const res = await browseListings(filters, 0);
      if (id !== requestId.current) return null;
      setItems(res.items);
      setHasMore(res.hasMore);
      setError(null);

      const sellerIds = [...new Set(res.items.map((item) => item.seller_id))];

      const badgeMap = await fetchApprovedSellerBadges(sellerIds);

      if (id !== requestId.current) return null;

      setSellerBadges(badgeMap);

      return null;
    } catch (e) {
      if (id !== requestId.current) return null;
      const message = getAuthErrorMessage(e);
      setError(message);
      return message;
    }
  }, [filters]);

  useEffect(() => {
    let cancelled = false;

    const timeout = setTimeout(() => {
      void loadFirst().finally(() => {
        if (!cancelled) setLoading(false);
      });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [loadFirst]);

  const loadMore = async () => {
    if (loading || loadingMore || loadingMoreRef.current || !hasMore) {
      return;
    }

    loadingMoreRef.current = true;

    const id = requestId.current;

    setLoadingMore(true);

    try {
      const res = await browseListings(filters, items.length);

      if (id !== requestId.current) return;

      setItems((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));

        const newItems = res.items.filter((item) => !existingIds.has(item.id));

        return [...prev, ...newItems];
      });

      const sellerIds = [...new Set(res.items.map((item) => item.seller_id))];

      const badgeMap = await fetchApprovedSellerBadges(sellerIds);

      if (id !== requestId.current) return;

      setSellerBadges((prev) => ({
        ...prev,
        ...badgeMap,
      }));

      setHasMore(res.hasMore);
    } catch (e) {
      if (id === requestId.current) {
        toast.error(getAuthErrorMessage(e));
      }
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    const message = await loadFirst();
    if (message) toast.error(message);
    setRefreshing(false);
  };

  const onRetry = () => {
    setLoading(true);
    loadFirst().finally(() => setLoading(false));
  };

  const hasFilters =
    sort !== "newest" ||
    !!minPrice ||
    !!maxPrice ||
    conditions.length > 0 ||
    !!location;

  const clearFilters = () => {
    setSort("newest");
    setMinPrice("");
    setMaxPrice("");
    setConditions([]);
    setLocation("");
  };

  const priceLabel =
    minPrice && maxPrice
      ? `RM ${minPrice} to ${maxPrice}`
      : minPrice
        ? `From RM ${minPrice}`
        : maxPrice
          ? `Up to RM ${maxPrice}`
          : "Price";

  const conditionLabel =
    conditions.length === 0
      ? "Condition"
      : conditions.length === 1
        ? (CONDITION_OPTIONS.find((o) => o.value === conditions[0])?.label ??
          "Condition")
        : `${conditions.length} conditions`;

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <IconButton
          icon="arrow-back"
          label="Go back"
          onPress={() => router.replace("/categories" as never)}
        />
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <SearchBar
        value={search}
        onChangeText={setSearch}
        onSubmit={submitSearch}
        placeholder={`Search in ${title.toLowerCase()}`}
      />

      {/* Seller search results */}
      {!categoryId && debounced.trim() && (
        <>
          {(sellerLoading || sellerResults.length > 0) && (
            <View style={styles.sellerSection}>
              <View style={styles.sellerSectionHeader}>
                <Text style={styles.sectionHeading}>Sellers</Text>

                {sellerLoading && (
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.primary}
                  />
                )}
              </View>

              {!sellerLoading &&
                sellerResults.map((seller) => (
                  <Pressable
                    key={seller.id}
                    style={styles.sellerRow}
                    onPress={() =>
                      router.push({
                        pathname: "/seller-profile/[id]",
                        params: { id: seller.id },
                      })
                    }
                  >
                    <Avatar
                      uri={seller.shop_avatar_url || seller.avatar_url}
                      name={seller.shop_name || seller.full_name}
                      size={46}
                    />

                    <View style={styles.sellerInfo}>
                      <View style={styles.sellerNameRow}>
                        <Text style={styles.sellerName} numberOfLines={1}>
                          {seller.shop_name || seller.full_name || "Seller"}
                        </Text>

                        {seller.is_student_verified && (
                          <StudentBadge variant="compact" />
                        )}
                      </View>

                      <Text style={styles.sellerSubtitle} numberOfLines={1}>
                        {seller.shop_name && seller.full_name
                          ? seller.full_name
                          : seller.university || "UniHub Seller"}
                      </Text>

                      {!!seller.shop_location && (
                        <Text style={styles.sellerLocation} numberOfLines={1}>
                          {seller.shop_location}
                        </Text>
                      )}
                    </View>

                    <Ionicons
                      name="chevron-forward"
                      size={19}
                      color={theme.colors.textMuted}
                    />
                  </Pressable>
                ))}
            </View>
          )}
        </>
      )}

      {debounced.trim() && <Text style={styles.sectionHeading}>Products</Text>}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
      >
        <FilterChip
          label={SORT_OPTIONS.find((o) => o.value === sort)?.short ?? "Sort"}
          active={sort !== "newest"}
          onPress={() => setSheet("sort")}
        />
        <FilterChip
          label={priceLabel}
          active={!!minPrice || !!maxPrice}
          onPress={() => setSheet("price")}
        />
        <FilterChip
          label={conditionLabel}
          active={conditions.length > 0}
          onPress={() => setSheet("condition")}
        />
        <FilterChip
          label={location || "Location"}
          active={!!location}
          onPress={() => setSheet("location")}
        />
        {hasFilters && (
          <Pressable onPress={clearFilters} hitSlop={8} style={styles.clearAll}>
            <Text style={styles.clearAllText}>Clear all</Text>
          </Pressable>
        )}
      </ScrollView>

      {!loading && (
        <Text style={styles.count}>
          {items.length}
          {hasMore ? "+" : ""}{" "}
          {items.length === 1 && !hasMore ? "result" : "results"}
        </Text>
      )}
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
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        updateCellsBatchingPeriod={50}
        windowSize={5}
        removeClippedSubviews
        ListHeaderComponent={header}
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator
              style={styles.more}
              color={theme.colors.primary}
            />
          ) : undefined
        }
        renderItem={({ item }) => (
          <View style={styles.cell}>
            {"skeleton" in item ? (
              <ListingCardSkeleton />
            ) : (
              <ListingCard
                item={item}
                sellerBadges={sellerBadges[item.seller_id] ?? []}
                onPress={() => handleListingPress(item.id)}
              />
            )}
          </View>
        )}
        ListEmptyComponent={
          error ? (
            <ErrorState message={error} onRetry={onRetry} />
          ) : sellerResults.length > 0 ? (
            <View style={{ paddingVertical: theme.spacing.xl }}>
              <Text
                style={{
                  textAlign: "center",
                  color: theme.colors.textMuted,
                  fontFamily: theme.fonts.body,
                }}
              >
                No products found. Explore the sellers above.
              </Text>
            </View>
          ) : (
            <EmptyState
              icon="search-outline"
              title="No results"
              message="Try changing or clearing your filters."
              actionLabel="Clear filters"
              onAction={() => {
                clearFilters();
                setSearch("");
                setDebounced("");
              }}
            />
          )
        }
      />

      <SortSheet
        visible={sheet === "sort"}
        onClose={() => setSheet(null)}
        value={sort}
        onApply={setSort}
      />
      <PriceSheet
        visible={sheet === "price"}
        onClose={() => setSheet(null)}
        min={minPrice}
        max={maxPrice}
        onApply={(mn, mx) => {
          setMinPrice(mn);
          setMaxPrice(mx);
        }}
      />
      <ConditionSheet
        visible={sheet === "condition"}
        onClose={() => setSheet(null)}
        value={conditions}
        onApply={setConditions}
      />
      <LocationSheet
        visible={sheet === "location"}
        onClose={() => setSheet(null)}
        value={location}
        suggestions={suggestions}
        onApply={setLocation}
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
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.md,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  title: {
    flexShrink: 1,
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xl,
    color: theme.colors.text,
  },
  chipsScroll: { marginHorizontal: -theme.spacing.sm },
  chips: {
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.sm,
    alignItems: "center",
  },
  clearAll: { paddingHorizontal: theme.spacing.sm, justifyContent: "center" },
  clearAllText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },
  count: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  more: { paddingVertical: theme.spacing.lg },
  sellerSection: {
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
  },

  sellerSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  sectionHeading: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },

  sellerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },

  sellerInfo: {
    flex: 1,
    gap: 3,
  },

  sellerNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
  },

  sellerName: {
    flexShrink: 1,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },

  sellerSubtitle: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },

  sellerLocation: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
});
