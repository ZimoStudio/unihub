import { IconButton } from "@/components/IconButton";
import { Skeleton } from "@/components/Skeleton";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Category = "buyer" | "seller";

type Border = {
  id: string;
  name: string;
  category: Category;
  image_url: string;
  points_cost: number;
  sort_order: number;
};

export default function AvatarRewardShop() {
  const router = useRouter();
  const { category: rawCategory } = useLocalSearchParams<{
    category?: string;
  }>();
  const { session, isReadOnly } = useAuth();

  const category: Category = rawCategory === "seller" ? "seller" : "buyer";

  const isSeller = category === "seller";

  const [borders, setBorders] = useState<Border[]>([]);
  const [ownedIds, setOwnedIds] = useState<string[]>([]);
  const [equippedId, setEquippedId] = useState<string | null>(null);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const userId = session?.user.id;
    if (!userId) return;

    try {
      const [borderResult, purchaseResult, equippedResult] = await Promise.all([
        supabase
          .from("avatar_borders")
          .select("id, name, category, image_url, points_cost, sort_order")
          .eq("category", category)
          .eq("is_active", true)
          .order("sort_order", { ascending: true }),

        supabase
          .from("user_avatar_border_purchases")
          .select("border_id, points_spent")
          .eq("user_id", userId)
          .eq("category", category),

        supabase
          .from("user_avatar_border_equipped")
          .select("border_id")
          .eq("user_id", userId)
          .eq("category", category)
          .maybeSingle(),
      ]);

      if (borderResult.error) throw borderResult.error;
      if (purchaseResult.error) throw purchaseResult.error;
      if (equippedResult.error) throw equippedResult.error;

      let earnedPoints = 0;

      if (isSeller) {
        const { data, error } = await supabase.rpc("get_public_seller_stats", {
          p_seller_id: userId,
        });

        if (error) throw error;
        earnedPoints = Number(data?.[0]?.total_points ?? 0);
      } else {
        const { data, error } = await supabase
          .from("buyer_points_ledger")
          .select("points")
          .eq("buyer_id", userId);

        if (error) throw error;

        earnedPoints = (data ?? []).reduce(
          (total, item) => total + Number(item.points ?? 0),
          0,
        );
      }

      const spentPoints = (purchaseResult.data ?? []).reduce(
        (total, item) => total + Number(item.points_spent ?? 0),
        0,
      );

      setBorders((borderResult.data ?? []) as Border[]);
      setOwnedIds((purchaseResult.data ?? []).map((item) => item.border_id));
      setEquippedId(equippedResult.data?.border_id ?? null);
      setBalance(Math.max(0, earnedPoints - spentPoints));
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    }
  }, [session?.user.id, category, isSeller]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setLoading(true);

      load().finally(() => {
        if (active) setLoading(false);
      });

      return () => {
        active = false;
      };
    }, [load]),
  );

  const handlePurchase = (border: Border) => {
    if (isReadOnly || busyId) return;

    if (balance < border.points_cost) {
      toast.error("Not enough points to redeem this border.");
      return;
    }

    Alert.alert(
      "Redeem border?",
      `Spend ${border.points_cost} ${isSeller ? "Seller" : "Buyer"} Points on ${border.name}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Redeem",
          onPress: async () => {
            setBusyId(border.id);

            try {
              const { error } = await supabase.rpc("redeem_avatar_border", {
                p_border_id: border.id,
              });

              if (error) throw error;

              toast.success("Border redeemed successfully.");
              await load();
            } catch (error) {
              toast.error(getAuthErrorMessage(error));
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    );
  };

  const handleEquip = async (border: Border) => {
    if (isReadOnly || busyId) return;

    setBusyId(border.id);

    try {
      const { error } = await supabase.rpc("equip_avatar_border", {
        p_border_id: border.id,
        p_category: category,
      });

      if (error) throw error;

      setEquippedId(border.id);
      toast.success("Avatar border equipped.");
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <IconButton
            icon="arrow-back"
            label="Go back"
            onPress={() => router.back()}
          />
          <View style={styles.headerInfo}>
            <Text style={styles.title}>
              {isSeller ? "Seller Reward Shop" : "Buyer Reward Shop"}
            </Text>
            <Text style={styles.subtitle}>
              Redeem and customise your avatar border
            </Text>
          </View>
        </View>

        <View style={styles.balanceCard}>
          <View style={styles.balanceIcon}>
            <Ionicons name="star" size={25} color={theme.colors.accent} />
          </View>
          <View style={styles.balanceInfo}>
            <Text style={styles.balanceLabel}>
              {isSeller ? "Seller Points" : "Buyer Points"}
            </Text>
            <Text style={styles.balanceValue}>
              {loading ? "—" : balance.toLocaleString("en-MY")}
            </Text>
          </View>
          <Ionicons
            name="wallet-outline"
            size={24}
            color={theme.colors.primary}
          />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Available Borders</Text>
          <Text style={styles.muted}>{borders.length} designs</Text>
        </View>

        {loading ? (
          <>
            <Skeleton height={190} radius={theme.radius.md} />
            <Skeleton height={190} radius={theme.radius.md} />
          </>
        ) : borders.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons
              name="color-palette-outline"
              size={32}
              color={theme.colors.textMuted}
            />
            <Text style={styles.emptyTitle}>No borders available</Text>
            <Text style={styles.muted}>
              New avatar borders will appear here when available.
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {borders.map((border) => {
              const owned = ownedIds.includes(border.id);
              const equipped = equippedId === border.id;
              const busy = busyId === border.id;

              return (
                <View key={border.id} style={styles.borderCard}>
                  <View style={styles.preview}>
                    <View style={styles.avatarPreview}>
                      <View style={styles.sampleAvatar}>
                        <Ionicons
                          name="person"
                          size={42}
                          color={theme.colors.primary}
                        />
                      </View>

                      <Image
                        source={{ uri: border.image_url }}
                        style={styles.borderOverlayPreview}
                        contentFit="contain"
                      />
                    </View>

                    {equipped && (
                      <View style={styles.equippedBadge}>
                        <Ionicons
                          name="checkmark-circle"
                          size={13}
                          color={theme.colors.white}
                        />
                        <Text style={styles.equippedText}>Equipped</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.borderName}>{border.name}</Text>

                  <Text style={styles.price}>
                    {border.points_cost === 0
                      ? "Free"
                      : `${border.points_cost.toLocaleString("en-MY")} Points`}
                  </Text>

                  {equipped ? (
                    <View style={styles.currentButton}>
                      <Ionicons
                        name="checkmark"
                        size={16}
                        color={theme.colors.success}
                      />
                      <Text style={styles.currentText}>Currently Equipped</Text>
                    </View>
                  ) : owned ? (
                    <Pressable
                      style={[
                        styles.actionButton,
                        busy && styles.disabledButton,
                      ]}
                      disabled={busy || isReadOnly}
                      onPress={() => handleEquip(border)}
                    >
                      <Text style={styles.actionText}>
                        {busy ? "Please wait..." : "Equip"}
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      style={[
                        styles.actionButton,
                        (busy || isReadOnly || balance < border.points_cost) &&
                          styles.disabledButton,
                      ]}
                      disabled={
                        busy || isReadOnly || balance < border.points_cost
                      }
                      onPress={() => handlePurchase(border)}
                    >
                      <Text style={styles.actionText}>
                        {busy
                          ? "Please wait..."
                          : border.points_cost === 0
                            ? "Get Free"
                            : "Redeem"}
                      </Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {isReadOnly && (
          <Text style={styles.muted}>
            Your account is in read-only mode. You can view borders but cannot
            redeem or equip them.
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  headerInfo: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xl,
    color: theme.colors.text,
  },
  subtitle: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  balanceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  balanceIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  balanceInfo: {
    flex: 1,
    gap: 3,
  },
  balanceLabel: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  balanceValue: {
    fontFamily: theme.fonts.display,
    fontSize: 26,
    color: theme.colors.primary,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  muted: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  grid: {
    gap: theme.spacing.md,
  },
  borderCard: {
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    gap: theme.spacing.sm,
  },
  preview: {
    height: 145,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarPreview: {
    width: 150,
    height: 150,
    alignItems: "center",
    justifyContent: "center",
  },

  sampleAvatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  borderOverlayPreview: {
    ...StyleSheet.absoluteFill,
    width: "100%",
    height: "100%",
  },
  equippedBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primary,
  },
  equippedText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: theme.colors.white,
  },
  borderName: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  price: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },
  actionButton: {
    minHeight: 42,
    borderRadius: theme.radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primary,
  },
  actionText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.white,
  },
  disabledButton: {
    opacity: 0.45,
  },
  currentButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.background,
  },
  currentText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.success,
  },
  empty: {
    alignItems: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.xl,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
  },
  emptyTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
});
