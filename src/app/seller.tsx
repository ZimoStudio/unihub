import { Button } from "@/components/Button";
import { ChipSelect } from "@/components/ChipSelect";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { IconButton } from "@/components/IconButton";
import { PriceDisplay } from "@/components/PriceDisplay";
import { Skeleton } from "@/components/Skeleton";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import {
  deleteListing,
  fetchMyListings,
  MyListing,
  setListingStatus,
} from "@/lib/listings";
import { toast } from "@/lib/toast";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Filter = "all" | "active" | "sold";

const STATUS = {
  active: {
    label: "Active",
    bg: theme.colors.successSoft,
    fg: theme.colors.success,
  },
  sold: { label: "Sold", bg: theme.colors.dangerSoft, fg: theme.colors.danger },
  hidden: {
    label: "Hidden",
    bg: theme.colors.placeholder,
    fg: theme.colors.textMuted,
  },
} as const;

export default function MyListings() {
  const router = useRouter();
  const { session, isReadOnly } = useAuth();
  const userId = session?.user.id;
  const { status } = useLocalSearchParams<{ status?: string }>();

  const [listings, setListings] = useState<MyListing[]>([]);
  const [filter, setFilter] = useState<Filter>(
    status === "active" || status === "sold" ? status : "all",
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      setListings(await fetchMyListings(userId));
      setError(null);
    } catch (e) {
      setError(getAuthErrorMessage(e));
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    let active = true;

    fetchMyListings(userId)
      .then((data) => {
        if (active) {
          setListings(data);
          setError(null);
        }
      })
      .catch((e) => {
        if (active) {
          setError(getAuthErrorMessage(e));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const onRetry = () => {
    setLoading(true);
    load().finally(() => setLoading(false));
  };

  const toggleSold = async (item: MyListing) => {
    if (isReadOnly) return;
    // Hanya listing Used boleh ditukar status secara manual.
    if (item.listing_type !== "used") return;

    // Listing Used yang sudah berjaya dijual tidak boleh diaktifkan semula.
    if (item.status === "sold" && item.has_completed_sale) {
      toast.error("This item has already been sold");
      return;
    }

    const next = item.status === "sold" ? "active" : "sold";

    setBusyId(item.id);

    try {
      await setListingStatus(item.id, next);

      setListings((prev) =>
        prev.map((listing) =>
          listing.id === item.id ? { ...listing, status: next } : listing,
        ),
      );

      toast.success(next === "sold" ? "Marked as sold" : "Listing reactivated");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = (item: MyListing) => {
    if (isReadOnly) return;
    Alert.alert(
      "Delete listing?",
      `"${item.title}" will be deleted permanently.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setBusyId(item.id);
            try {
              await deleteListing(item.id);
              setListings((prev) => prev.filter((l) => l.id !== item.id));
              toast.success("Listing deleted");
            } catch (e) {
              toast.error(getAuthErrorMessage(e));
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    );
  };

  const counts = {
    all: listings.length,
    active: listings.filter((l) => l.status === "active").length,
    sold: listings.filter((l) => l.status === "sold").length,
  };
  const visible =
    filter === "all" ? listings : listings.filter((l) => l.status === filter);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <View style={styles.header}>
          <IconButton
            icon="arrow-back"
            label="Go back"
            onPress={() => router.back()}
          />
          <Text style={styles.title}>Seller center</Text>
        </View>
        {!isReadOnly && (
          <Button
            title="Post a new item"
            onPress={() => router.push("/sell")}
          />
        )}
        <Button
          title="View My Sales"
          variant="outline"
          onPress={() => router.push("/my-sales")}
        />
        <ChipSelect
          label="Filter listings"
          options={[
            { value: "all" as Filter, label: `All (${counts.all})` },
            { value: "active" as Filter, label: `Active (${counts.active})` },
            { value: "sold" as Filter, label: `Sold (${counts.sold})` },
          ]}
          value={filter}
          onChange={setFilter}
        />
      </View>

      {loading ? (
        <View style={styles.list}>
          <Skeleton height={160} radius={theme.radius.md} />
          <Skeleton height={160} radius={theme.radius.md} />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={onRefresh}
          ListEmptyComponent={
            error ? (
              <ErrorState message={error} onRetry={onRetry} />
            ) : filter === "all" ? (
              <EmptyState
                icon="pricetags-outline"
                title="No listings yet"
                message={
                  isReadOnly
                    ? "You can view your listings, but posting items is unavailable."
                    : "Items you sell will show up here."
                }
                actionLabel={!isReadOnly ? "Post an item" : undefined}
                onAction={!isReadOnly ? () => router.push("/sell") : undefined}
              />
            ) : (
              <EmptyState
                icon="pricetags-outline"
                title={`No ${filter} listings`}
              />
            )
          }
          renderItem={({ item }) => {
            const busy = busyId === item.id;
            const st = STATUS[item.status];
            return (
              <View style={[styles.listing, busy && { opacity: 0.5 }]}>
                <Pressable
                  style={styles.listingMain}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${item.title}`}
                  onPress={() =>
                    router.push({
                      pathname: "/listing/[id]",
                      params: { id: item.id },
                    })
                  }
                >
                  {item.thumbnail_images?.[0] || item.images?.[0] ? (
                    <Image
                      source={{
                        uri: item.thumbnail_images?.[0] || item.images?.[0],
                      }}
                      style={styles.thumb}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                      recyclingKey={
                        item.thumbnail_images?.[0] || item.images?.[0]
                      }
                      allowDownscaling
                    />
                  ) : (
                    <View style={[styles.thumb, styles.thumbEmpty]}>
                      <Ionicons
                        name="image-outline"
                        size={22}
                        color={theme.colors.disabled}
                      />
                    </View>
                  )}
                  <View style={styles.listingInfo}>
                    <Text style={styles.listingTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <PriceDisplay value={item.price} decimals={2} />
                    <View style={[styles.pill, { backgroundColor: st.bg }]}>
                      <Text style={[styles.pillText, { color: st.fg }]}>
                        {st.label}
                      </Text>
                    </View>
                  </View>
                </Pressable>

                <View style={styles.actions}>
                  {!isReadOnly && (
                    <View style={styles.action}>
                      <Button
                        title="Edit"
                        variant="outline"
                        size="sm"
                        disabled={busy || item.has_completed_sale}
                        onPress={() =>
                          router.push({
                            pathname: "/sell",
                            params: { id: item.id },
                          })
                        }
                      />
                    </View>
                  )}

                  {!isReadOnly &&
                    item.listing_type === "used" &&
                    !(item.status === "sold" && item.has_completed_sale) && (
                      <View style={styles.actionWide}>
                        <Button
                          title={
                            item.status === "sold"
                              ? "Reactivate"
                              : "Mark as sold"
                          }
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onPress={() => toggleSold(item)}
                        />
                      </View>
                    )}

                  {!isReadOnly && (
                    <IconButton
                      icon="trash-outline"
                      label="Delete listing"
                      onPress={() => confirmDelete(item)}
                    />
                  )}
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  top: {
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.sm,
  },
  header: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  list: {
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
  },
  listing: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  listingMain: { flexDirection: "row", gap: theme.spacing.md },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.placeholder,
  },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
  listingInfo: { flex: 1, gap: theme.spacing.xs },
  listingTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  pill: {
    alignSelf: "flex-start",
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
  },
  pillText: { fontFamily: theme.fonts.bodyBold, fontSize: theme.font.xs },
  actions: { flexDirection: "row", gap: theme.spacing.sm },
  action: { flex: 1 },
  actionWide: { flex: 1.6 },
});
