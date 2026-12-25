import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { hasReviewedTransaction } from "@/lib/reviews";
import type { MyPurchase } from "@/lib/transactions";
import { fetchMyPurchases } from "@/lib/transactions";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Filter = "all" | "toShip" | "toReceive" | "toRate" | "completed";

export default function MyPurchases() {
  const params = useLocalSearchParams<{ filter?: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const [items, setItems] = useState<MyPurchase[]>([]);
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<Filter>(() => {
    const value = params.filter;

    if (
      value === "toShip" ||
      value === "toReceive" ||
      value === "toRate" ||
      value === "completed"
    ) {
      return value;
    }

    return "all";
  });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session?.user.id) return;

    try {
      const purchases = await fetchMyPurchases();

      const completed = purchases.filter((item) => item.status === "completed");

      const reviewResults = await Promise.all(
        completed.map((item) => hasReviewedTransaction(item.id)),
      );

      const reviewed = new Set(
        completed
          .filter((_, index) => reviewResults[index])
          .map((item) => item.id),
      );

      setItems(purchases);
      setReviewedIds(reviewed);
    } catch (error) {
      console.error("Gagal memuatkan pembelian:", error);
    } finally {
      setLoading(false);
    }
  }, [session?.user.id]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  const filtered = items.filter((item) => {
    switch (filter) {
      case "toShip":
        return item.status === "pending" && !item.seller_confirmed_at;

      case "toReceive":
        return (
          item.status === "pending" &&
          !!item.seller_confirmed_at &&
          !item.buyer_confirmed_at
        );

      case "toRate":
        return item.status === "completed" && !reviewedIds.has(item.id);

      case "completed":
        return item.status === "completed";

      default:
        return true;
    }
  });

  const purchaseNumbers = new Map(
    [...items].reverse().map((item, index) => [item.id, index + 1]),
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(tabs)/profile");
            }
          }}
        >
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>My Purchases</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabs}
        contentContainerStyle={styles.tabsContent}
      >
        {(
          ["all", "toShip", "toReceive", "toRate", "completed"] as Filter[]
        ).map((value) => (
          <Pressable
            key={value}
            onPress={() => setFilter(value)}
            style={[styles.tab, filter === value && styles.activeTab]}
          >
            <Text
              numberOfLines={1}
              style={[styles.tabText, filter === value && styles.activeText]}
            >
              {value === "all"
                ? "All"
                : value === "toShip"
                  ? "To Ship"
                  : value === "toReceive"
                    ? "To Receive"
                    : value === "toRate"
                      ? "To Rate"
                      : "Completed"}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator
          style={{ marginTop: 40 }}
          color={theme.colors.primary}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {filtered.length === 0 ? (
            <Text style={styles.empty}>No purchases yet.</Text>
          ) : (
            filtered.map((item) => {
              const firstItem = item.items[0];

              const totalPrice = item.items.reduce(
                (total, product) =>
                  total + Number(product.quantity) * Number(product.unit_price),
                0,
              );

              const totalQuantity = item.items.reduce(
                (total, product) => total + Number(product.quantity),
                0,
              );

              return (
                <Pressable
                  key={item.id}
                  style={styles.card}
                  onPress={() =>
                    router.push({
                      pathname: "/purchase-details/[id]",
                      params: { id: item.id },
                    })
                  }
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.purchaseNumber}>
                      Purchase #{purchaseNumbers.get(item.id)}
                    </Text>

                    <View
                      style={[
                        styles.statusBadge,
                        item.status === "completed"
                          ? styles.completedBadge
                          : styles.pendingBadge,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          item.status === "completed"
                            ? styles.completedText
                            : styles.pendingText,
                        ]}
                      >
                        {item.status === "completed" ? "Completed" : "Pending"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.productRow}>
                    {firstItem?.image_url ? (
                      <Image
                        source={{ uri: firstItem.image_url }}
                        style={styles.productImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[styles.productImage, styles.imagePlaceholder]}
                      >
                        <Text style={styles.placeholderText}>No Image</Text>
                      </View>
                    )}

                    <View style={styles.productInfo}>
                      <Text style={styles.productName} numberOfLines={2}>
                        {firstItem?.listing_title ??
                          item.listing?.title ??
                          "Product"}
                      </Text>

                      {item.items.length > 1 && (
                        <Text style={styles.detail}>
                          +{item.items.length - 1} more product(s)
                        </Text>
                      )}

                      <Text style={styles.detail}>
                        Quantity: {totalQuantity || item.quantity}
                      </Text>

                      <Text style={styles.price}>
                        RM {totalPrice.toFixed(2)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardFooter}>
                    <View style={styles.footerInfo}>
                      <Text style={styles.detail}>
                        {new Date(item.created_at).toLocaleDateString("en-MY")}
                      </Text>

                      <Text style={styles.transactionId}>
                        ID: {item.id.slice(0, 8)}
                      </Text>
                    </View>

                    <Text style={styles.link}>View transaction ›</Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 18,
  },
  back: { fontSize: 30, color: theme.colors.text },
  title: {
    fontSize: 20,
    fontFamily: theme.fonts.heading,
    color: theme.colors.text,
  },
  tabs: {
    flexGrow: 0,
    flexShrink: 0,
    height: 54,
    borderBottomWidth: 1,
    borderColor: theme.colors.border,
  },

  tabsContent: {
    flexDirection: "row",
    alignItems: "stretch",
  },

  tab: {
    minWidth: 104,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: theme.colors.primary,
  },

  tabText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: "500",
  },

  activeText: {
    color: theme.colors.primary,
    fontWeight: "700",
  },

  content: {
    padding: 16,
    gap: 14,
  },

  card: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 14,
  },

  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  purchaseNumber: {
    fontSize: 15,
    fontWeight: "700",
    color: theme.colors.primary,
  },

  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },

  completedBadge: {
    backgroundColor: "#E2F5E9",
  },

  pendingBadge: {
    backgroundColor: "#FFF1D6",
  },

  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },

  completedText: {
    color: "#23834A",
  },

  pendingText: {
    color: "#A56A12",
  },

  productRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },

  productImage: {
    width: 88,
    height: 88,
    borderRadius: 12,
    backgroundColor: theme.colors.background,
  },

  imagePlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },

  placeholderText: {
    color: theme.colors.textMuted,
    fontSize: 10,
  },

  productInfo: {
    flex: 1,
    gap: 5,
  },

  productName: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: "700",
  },

  detail: {
    color: theme.colors.textMuted,
    fontSize: 12,
  },

  price: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: "700",
    marginTop: 2,
  },

  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 12,
    gap: 10,
  },

  footerInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },

  transactionId: {
    color: theme.colors.textMuted,
    fontSize: 11,
  },

  link: {
    color: theme.colors.primary,
    fontWeight: "700",
    fontSize: 13,
  },

  empty: {
    textAlign: "center",
    marginTop: 40,
    color: theme.colors.textMuted,
  },
});
