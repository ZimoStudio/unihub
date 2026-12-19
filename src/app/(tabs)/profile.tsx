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
import { fetchMyListings, fetchMyProfile, MyProfile } from "@/lib/listings";
import { hasReviewedTransaction } from "@/lib/reviews";
import { toast } from "@/lib/toast";
import { fetchMyPurchases } from "@/lib/transactions";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function Tile({
  count,
  label,
  onPress,
}: {
  count: number;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} listings: ${count}`}
      style={({ pressed }) => [
        styles.tile,
        pressed && { backgroundColor: theme.colors.placeholder },
      ]}
    >
      <Text style={styles.tileNum}>{count}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </Pressable>
  );
}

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
  const { session, isAdmin } = useAuth();
  const router = useRouter();
  const userId = session?.user.id;

  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [counts, setCounts] = useState({ active: 0, sold: 0 });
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
      const [p, l, purchases] = await Promise.all([
        fetchMyProfile(),
        fetchMyListings(userId),
        fetchMyPurchases(),
      ]);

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

      setCounts({
        active: l.filter((x) => x.status === "active").length,
        sold: l.filter((x) => x.status === "sold").length,
      });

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
            <Avatar uri={profile?.avatar_url} name={name} size={72} />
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

          {features.studentVerification && !profile?.is_student_verified && (
            <Button
              title="Verify student status"
              variant="secondary"
              onPress={() => router.push("/verify-student")}
            />
          )}

          <Button
            title="Edit profile"
            variant="outline"
            onPress={() => router.push("/edit-profile")}
          />

          {isAdmin && (
            <Button
              title="Admin Reports"
              onPress={() => router.push("/admin/reports")}
            />
          )}
        </View>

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

        {/* My Sales */}
        <View style={styles.selling}>
          <Pressable
            onPress={() => router.push("/my-sales")}
            style={styles.sellingHead}
          >
            <Text style={styles.sectionTitle}>Selling</Text>
            <View style={styles.viewAll}>
              <Text style={styles.viewAllText}>My Sales</Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.colors.textMuted}
              />
            </View>
          </Pressable>
        </View>

        {/* My listings */}
        <View style={styles.selling}>
          <Pressable
            onPress={() => router.push("/seller")}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.sellingHead,
              pressed && { backgroundColor: theme.colors.placeholder },
            ]}
          >
            <Text style={styles.sectionTitle}>Selling</Text>
            <View style={styles.viewAll}>
              <Text style={styles.viewAllText}>Seller center</Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.colors.textMuted}
              />
            </View>
          </Pressable>
          <View style={styles.tiles}>
            <Tile
              count={counts.active}
              label="Active"
              onPress={() =>
                router.push({
                  pathname: "/seller",
                  params: { status: "active" },
                })
              }
            />
            <View style={styles.sellingFooter}>
              <Button
                title="Post an item"
                onPress={() => router.push("/sell")}
              />
            </View>
            <View style={styles.divider} />
            <Tile
              count={counts.sold}
              label="Sold"
              onPress={() =>
                router.push({
                  pathname: "/seller",
                  params: { status: "sold" },
                })
              }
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
  sellingFooter: {
    padding: theme.spacing.lg,
    borderTopWidth: theme.border.width,
    borderTopColor: theme.colors.border,
  },
  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  viewAll: { flexDirection: "row", alignItems: "center", gap: 2 },
  viewAllText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  tiles: { flexDirection: "row", alignItems: "stretch" },
  tile: { flex: 1, alignItems: "center", paddingVertical: theme.spacing.lg },
  tileNum: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.xl,
    color: theme.colors.text,
  },
  tileLabel: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  divider: { width: theme.border.width, backgroundColor: theme.colors.border },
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
});
