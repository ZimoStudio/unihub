import { BrandMark } from "@/components/BrandMark";
import { CartButton } from "@/components/CartButton";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { ListingCard, ListingCardSkeleton } from "@/components/ListingCard";
import { BannerSlide, PromoBanner } from "@/components/PromoBanner";
import { SearchBar } from "@/components/SearchBar";
import { theme } from "@/constants/appTheme";
import { features } from "@/constants/features";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import {
  fetchFreshListings,
  fetchMyProfile,
  fetchPopularListings,
} from "@/lib/listings";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { Listing } from "@/types/listing";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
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
  const [freshItems, setFreshItems] = useState<Listing[]>([]);
  const [popularItems, setPopularItems] = useState<Listing[]>([]);
  const [sellerBadges, setSellerBadges] = useState<
    Record<string, SellerBadge[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);

  useEffect(() => {
    fetchMyProfile()
      .then((p) => setVerified(p.is_student_verified))
      .catch(() => {});
  }, []);

  // Pulang mesej ralat, atau null jika berjaya

  const load = useCallback(async (): Promise<string | null> => {
    try {
      const [freshListings, popularListings] = await Promise.all([
        fetchFreshListings(),
        fetchPopularListings(),
      ]);

      setFreshItems(freshListings);
      setPopularItems(popularListings);
      setError(null);

      // Gabungkan kedua-dua seksyen untuk mendapatkan seller badges.
      const allListings = [...freshListings, ...popularListings];

      const sellerIds = [...new Set(allListings.map((item) => item.seller_id))];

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
      {/* Header */}
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <BrandMark size={42} />
          <View style={styles.brandText}>
            <Text style={styles.brandTitle}>UniHub</Text>
            <Text style={styles.brandSubtitle}>Campus marketplace</Text>
          </View>
        </View>

        <CartButton />
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <SearchBar
          value=""
          onChangeText={() => {}}
          placeholder="Search textbooks, gadgets..."
          onPress={() => router.push("/search")}
        />
      </View>

      {/* Promo banner - kekal walaupun kategori dipilih */}
      <PromoBanner slides={slides} />

      {/* Listings heading */}
      <View style={styles.sectionRow}>
        <View>
          <Text style={styles.sectionEyebrow}>JUST FOR YOU</Text>
          <Text style={styles.section}>Fresh listings</Text>
        </View>

        <View style={styles.sectionRight}>
          {!loading && (
            <Text style={styles.count}>
              {freshItems.length} {freshItems.length === 1 ? "item" : "items"}
            </Text>
          )}
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <FlatList
        data={loading ? SKELETON_ROWS : freshItems}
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
        ListFooterComponent={
          <View style={styles.popularSection}>
            <Text style={styles.sectionTitle}>Popular Items</Text>

            {popularItems.length > 0 ? (
              <FlatList
                data={popularItems}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <View style={styles.popularCard}>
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
                  </View>
                )}
              />
            ) : (
              <Text style={styles.emptyPopularText}>
                Belum ada item popular.
              </Text>
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F8F9FC",
  },
  list: {
    flexGrow: 1,
    paddingHorizontal: 8,
    paddingBottom: 28,
  },
  cell: {
    width: "50%",
    paddingHorizontal: 6,
    paddingBottom: 12,
  },
  header: {
    gap: 17,
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 15,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandText: {
    gap: 1,
  },
  brandTitle: {
    fontFamily: theme.fonts.display,
    fontSize: 25,
    color: theme.colors.text,
  },
  brandSubtitle: {
    fontFamily: theme.fonts.body,
    fontSize: 11,
    color: theme.colors.textMuted,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EEF0F4",
  },
  searchWrap: {
    width: "100%",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 2,
  },
  sectionEyebrow: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 1.1,
    color: theme.colors.primary,
    marginBottom: 3,
  },
  section: {
    fontFamily: theme.fonts.heading,
    fontSize: 20,
    color: theme.colors.text,
  },
  count: {
    fontFamily: theme.fonts.body,
    fontSize: 11,
    color: theme.colors.textMuted,
  },
  sectionRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  popularSection: {
    marginTop: 24,
    marginBottom: 24,
  },

  popularCard: {
    width: 180,
    marginRight: 12,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.text,
    marginBottom: 14,
  },

  emptyPopularText: {
    fontSize: 13,
    color: theme.colors.textMuted,
    paddingVertical: 12,
    textAlign: "center",
  },
});
