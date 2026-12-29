import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { IconButton } from "@/components/IconButton";
import { Skeleton } from "@/components/Skeleton";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { features } from "@/constants/features";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import { fetchMyProfile, MyProfile } from "@/lib/listings";
import { hasReviewedTransaction } from "@/lib/reviews";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { fetchMyPurchases } from "@/lib/transactions";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function PurchaseTile({
  icon,
  label,
  count,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  count: number;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.purchaseTile} onPress={onPress}>
      <View style={styles.purchaseIcon}>
        <Ionicons name={icon} size={24} color={theme.colors.primary} />
        {count > 0 && (
          <View style={styles.purchaseBadge}>
            <Text style={styles.purchaseBadgeText}>
              {count > 9 ? "9+" : count}
            </Text>
          </View>
        )}
      </View>
      <Text style={styles.purchaseLabel}>{label}</Text>
    </Pressable>
  );
}

export default function Profile() {
  const { session, isAdmin, isReadOnly } = useAuth();
  const router = useRouter();
  const userId = session?.user.id;

  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [buyerBorderUri, setBuyerBorderUri] = useState<string | null>(null);
  const [purchaseCounts, setPurchaseCounts] = useState({
    toShip: 0,
    toReceive: 0,
    toRate: 0,
    completed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;

    try {
      const [p, purchases] = await Promise.all([
        fetchMyProfile(),
        fetchMyPurchases(),
      ]);

      // Load equipped Buyer border
      const { data: equippedBorder, error: equippedError } = await supabase
        .from("user_avatar_border_equipped")
        .select("border_id")
        .eq("user_id", userId)
        .eq("category", "buyer")
        .maybeSingle();

      if (equippedError) throw equippedError;

      let borderUri: string | null = null;

      if (equippedBorder?.border_id) {
        const { data: border, error: borderError } = await supabase
          .from("avatar_borders")
          .select("image_url")
          .eq("id", equippedBorder.border_id)
          .maybeSingle();

        if (borderError) throw borderError;

        borderUri = border?.image_url ?? null;
      }

      setBuyerBorderUri(borderUri);

      const completedPurchases = purchases.filter(
        (item) => item.status === "completed",
      );

      const reviewResults = await Promise.all(
        completedPurchases.map((item) => hasReviewedTransaction(item.id)),
      );

      const reviewedIds = new Set(
        completedPurchases
          .filter((_, index) => reviewResults[index])
          .map((item) => item.id),
      );

      setProfile(p);

      setPurchaseCounts({
        toShip: purchases.filter(
          (item) => item.status === "pending" && !item.seller_confirmed_at,
        ).length,

        toReceive: purchases.filter(
          (item) =>
            item.status === "pending" &&
            !!item.seller_confirmed_at &&
            !item.buyer_confirmed_at,
        ).length,

        toRate: completedPurchases.filter((item) => !reviewedIds.has(item.id))
          .length,

        completed: completedPurchases.length,
      });

      setError(null);
    } catch (e) {
      const message = getAuthErrorMessage(e);
      setError(message);
      toast.error(message);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  const onRetry = () => {
    setLoading(true);
    load().finally(() => setLoading(false));
  };

  const header = (
    <View style={styles.header}>
      <Text style={styles.title}>Account</Text>
      <IconButton
        icon="settings-outline"
        label="Settings"
        onPress={() => router.push("/settings")}
      />
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.content}>
          {header}
          <View style={styles.card}>
            <View style={styles.identity}>
              <Skeleton width={72} height={72} radius={36} />
              <View style={styles.identityText}>
                <Skeleton height={20} width="60%" />
                <Skeleton height={14} width="40%" />
              </View>
            </View>
            <Skeleton height={14} width="70%" />
            <Skeleton height={48} radius={theme.radius.md} />
          </View>
          <Skeleton height={104} radius={theme.radius.md} />
        </View>
      </SafeAreaView>
    );
  }

  if (error && !profile) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.content}>{header}</View>
        <ErrorState message={error} onRetry={onRetry} />
      </SafeAreaView>
    );
  }

  const name = profile?.full_name ?? "User";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {header}

        {/* Kad profil */}
        <View style={styles.card}>
          <View style={styles.identity}>
            <Avatar
              uri={profile?.avatar_url}
              name={name}
              size={72}
              borderUri={buyerBorderUri}
            />
            <View style={styles.identityText}>
              <Text style={styles.name} numberOfLines={1}>
                {name}
              </Text>
              {profile?.is_student_verified ? (
                <View style={styles.studentRow}>
                  <StudentBadge />
                  {!!profile.university && (
                    <Text style={styles.muted} numberOfLines={1}>
                      {profile.university}
                    </Text>
                  )}
                </View>
              ) : (
                <Text style={styles.muted}>Not verified as student</Text>
              )}
            </View>
          </View>

          {isReadOnly && (
            <View style={styles.readOnlyNotice}>
              <Ionicons
                name="lock-closed-outline"
                size={16}
                color={theme.colors.textMuted}
              />
              <Text style={styles.muted}>
                Your account is in read-only mode. You can browse UniHub, but
                account changes and transactions are disabled.
              </Text>
            </View>
          )}

          <View style={styles.contact}>
            <View style={styles.contactRow}>
              <Ionicons
                name="mail-outline"
                size={16}
                color={theme.colors.textMuted}
              />
              <Text style={styles.muted} numberOfLines={1}>
                {session?.user.email}
              </Text>
            </View>
            {!!profile?.phone && (
              <View style={styles.contactRow}>
                <Ionicons
                  name="call-outline"
                  size={16}
                  color={theme.colors.textMuted}
                />
                <Text style={styles.muted}>{profile.phone}</Text>
              </View>
            )}
          </View>

          <View style={styles.aboutSection}>
            <Text style={styles.aboutTitle}>About Me</Text>
            <Text style={styles.aboutText}>
              {profile?.about_me?.trim() || "No introduction yet."}
            </Text>
          </View>

          {!isReadOnly &&
            features.studentVerification &&
            !profile?.is_student_verified && (
              <Button
                title="Verify student status"
                variant="secondary"
                onPress={() => router.push("/verify-student")}
              />
            )}

          {!isReadOnly && (
            <Button
              title="Edit profile"
              variant="outline"
              onPress={() => router.push("/edit-profile")}
            />
          )}

          {isAdmin && (
            <Button
              title="Admin Reports"
              onPress={() => router.push("/admin/reports")}
            />
          )}
        </View>

        {/* Spin Reward */}
        <Pressable
          style={styles.rewardShopRow}
          onPress={() => router.push("/spin-reward")}
        >
          <View style={styles.rewardShopIcon}>
            <Ionicons
              name="sync-circle-outline"
              size={25}
              color={theme.colors.primary}
            />
          </View>

          <View style={styles.rewardShopInfo}>
            <Text style={styles.sectionTitle}>Spin Reward</Text>
            <Text style={styles.muted}>
              Spin daily or earn extra spins from completed COD transactions
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={19}
            color={theme.colors.textMuted}
          />
        </Pressable>

        {/* Buyer Reward Shop */}
        <Pressable
          style={styles.rewardShopRow}
          onPress={() =>
            router.push({
              pathname: "/avatar-reward-shop",
              params: { category: "buyer" },
            })
          }
        >
          <View style={styles.rewardShopIcon}>
            <Ionicons
              name="color-palette-outline"
              size={23}
              color={theme.colors.primary}
            />
          </View>

          <View style={styles.rewardShopInfo}>
            <Text style={styles.sectionTitle}>Buyer Reward Shop</Text>
            <Text style={styles.muted}>
              Redeem borders using your Buyer Points
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={19}
            color={theme.colors.textMuted}
          />
        </Pressable>

        {/* My Purchases */}
        <View style={styles.selling}>
          <View style={styles.sellingHead}>
            <Text style={styles.sectionTitle}>My Purchases</Text>
            <Pressable onPress={() => router.push("/my-purchases")}>
              <Text style={styles.viewAllText}>View All</Text>
            </Pressable>
          </View>

          <View style={styles.purchaseRow}>
            <PurchaseTile
              icon="cube-outline"
              label="To Ship"
              count={purchaseCounts.toShip}
              onPress={() => router.push("/my-purchases?filter=toShip")}
            />

            <PurchaseTile
              icon="car-outline"
              label="To Receive"
              count={purchaseCounts.toReceive}
              onPress={() => router.push("/my-purchases?filter=toReceive")}
            />

            <PurchaseTile
              icon="star-outline"
              label="To Rate"
              count={purchaseCounts.toRate}
              onPress={() => router.push("/my-purchases?filter=toRate")}
            />

            <PurchaseTile
              icon="checkmark-circle-outline"
              label="Completed"
              count={purchaseCounts.completed}
              onPress={() => router.push("/my-purchases?filter=completed")}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  content: {
    padding: theme.spacing.lg,
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  card: {
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.lg,
  },
  identityText: { flex: 1, gap: theme.spacing.xs },
  name: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.xl,
    color: theme.colors.text,
  },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  muted: {
    flexShrink: 1,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  contact: { gap: theme.spacing.xs },
  aboutSection: {
    gap: theme.spacing.xs,
  },
  aboutTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  aboutText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
    lineHeight: 22,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  selling: {
    overflow: "hidden",
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  sellingHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: theme.spacing.lg,
    borderBottomWidth: theme.border.width,
    borderBottomColor: theme.colors.border,
  },
  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  viewAllText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  purchaseRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
  },
  purchaseTile: {
    flex: 1,
    alignItems: "center",
    gap: 12,
    paddingBottom: 8,
  },
  purchaseIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  purchaseBadge: {
    position: "absolute",
    top: -5,
    right: -8,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  purchaseBadgeText: {
    color: theme.colors.white,
    fontSize: 10,
    fontWeight: "700",
  },
  purchaseLabel: {
    fontSize: 11,
    color: theme.colors.text,
    textAlign: "center",
  },
  readOnlyNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.background,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
  },
  rewardShopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  rewardShopIcon: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.background,
  },
  rewardShopInfo: {
    flex: 1,
    gap: 3,
  },
});
