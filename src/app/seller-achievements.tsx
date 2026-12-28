import { ErrorState } from "@/components/ErrorState";
import { IconButton } from "@/components/IconButton";
import { Skeleton } from "@/components/Skeleton";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type SellerBadge = {
  id: string;
  name: string;
  description: string | null;
  points_required: number;
  transactions_required: number;
};

type BadgeApplication = {
  id: string;
  status: "pending" | "approved";
  badge: SellerBadge;
};

const BADGE_TARGETS = [
  { name: "Trusted Seller", points: 100, transactions: 5 },
  { name: "Top Seller", points: 300, transactions: 15 },
  { name: "Elite Seller", points: 600, transactions: 30 },
];

function getSellerBadgeColors(name: string) {
  switch (name) {
    case "Trusted Seller":
      return {
        background: "#F8E8DC",
        border: "#B87333",
        text: "#8C4B24",
      };
    case "Top Seller":
      return {
        background: "#E9EDF2",
        border: "#8A929D",
        text: "#56616F",
      };
    case "Elite Seller":
      return {
        background: "#FFF2CC",
        border: "#C18A16",
        text: "#805B08",
      };
    default:
      return {
        background: theme.colors.background,
        border: theme.colors.border,
        text: theme.colors.text,
      };
  }
}

export default function SellerAchievements() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id;

  const [sellerPoints, setSellerPoints] = useState(0);
  const [completedSales, setCompletedSales] = useState(0);
  const [approvedBadges, setApprovedBadges] = useState<BadgeApplication[]>([]);
  const [pendingBadges, setPendingBadges] = useState<BadgeApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;

    try {
      const [statsResult, badgesResult] = await Promise.all([
        supabase.rpc("get_public_seller_stats", {
          p_seller_id: userId,
        }),
        supabase
          .from("seller_badge_applications")
          .select(
            "id, status, badge:seller_badges(id, name, description, points_required, transactions_required)",
          )
          .eq("seller_id", userId)
          .in("status", ["approved", "pending"]),
      ]);

      if (statsResult.error) throw statsResult.error;
      if (badgesResult.error) throw badgesResult.error;

      const stats = statsResult.data?.[0];

      setSellerPoints(Number(stats?.total_points ?? 0));
      setCompletedSales(Number(stats?.completed_transactions ?? 0));

      const validBadges = (badgesResult.data ?? []).filter(
        (item) => item.badge !== null,
      ) as unknown as BadgeApplication[];

      setApprovedBadges(
        validBadges.filter((item) => item.status === "approved"),
      );
      setPendingBadges(validBadges.filter((item) => item.status === "pending"));

      setError(null);
    } catch (e) {
      const message = getAuthErrorMessage(e);
      setError(message);
      toast.error(message);
    }
  }, [userId]);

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

  const nextBadge =
    pendingBadges.length > 0
      ? undefined
      : BADGE_TARGETS.find(
          (badge) =>
            !approvedBadges.some((item) => item.badge.name === badge.name) &&
            (sellerPoints < badge.points ||
              completedSales < badge.transactions),
        );

  const badgeProgress = nextBadge
    ? Math.min(
        sellerPoints / nextBadge.points,
        completedSales / nextBadge.transactions,
        1,
      )
    : 1;

  const onRetry = () => {
    setLoading(true);
    load().finally(() => setLoading(false));
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.content}>
          <View style={styles.header}>
            <IconButton
              icon="arrow-back"
              label="Go back"
              onPress={() => router.back()}
            />
            <Text style={styles.title}>My Seller Achievements</Text>
          </View>
          <Skeleton height={150} radius={theme.radius.md} />
          <Skeleton height={120} radius={theme.radius.md} />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.content}>
          <View style={styles.header}>
            <IconButton
              icon="arrow-back"
              label="Go back"
              onPress={() => router.back()}
            />
            <Text style={styles.title}>My Seller Achievements</Text>
          </View>
        </View>
        <ErrorState message={error} onRetry={onRetry} />
      </SafeAreaView>
    );
  }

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
            <Text style={styles.title}>My Seller Achievements</Text>
            <Text style={styles.subtitle}>
              Track your seller performance and milestones
            </Text>
          </View>
        </View>

        <View style={styles.achievementCard}>
          <Text style={styles.sectionTitle}>Seller Overview</Text>

          <View style={styles.sellerStats}>
            <View style={styles.sellerStatItem}>
              <Ionicons name="star" size={25} color={theme.colors.accent} />
              <Text style={styles.sellerStatValue}>{sellerPoints}</Text>
              <Text style={styles.muted}>Total Points</Text>
            </View>

            <View style={styles.sellerStatItem}>
              <Ionicons
                name="checkmark-circle"
                size={25}
                color={theme.colors.primary}
              />
              <Text style={styles.sellerStatValue}>{completedSales}</Text>
              <Text style={styles.muted}>Completed Sales</Text>
            </View>
          </View>
        </View>

        <View style={styles.achievementCard}>
          <Text style={styles.sectionTitle}>Earned Badges</Text>

          {approvedBadges.length === 0 ? (
            <Text style={styles.muted}>No seller badges earned yet.</Text>
          ) : (
            approvedBadges.map((item) => {
              const colors = getSellerBadgeColors(item.badge.name);

              return (
                <View
                  key={item.id}
                  style={[
                    styles.badgeRow,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Ionicons name="ribbon" size={21} color={colors.text} />
                  <View style={styles.badgeInfo}>
                    <Text style={[styles.badgeText, { color: colors.text }]}>
                      {item.badge.name}
                    </Text>
                    {!!item.badge.description && (
                      <Text
                        style={[
                          styles.badgeDescription,
                          { color: colors.text },
                        ]}
                      >
                        {item.badge.description}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </View>

        {pendingBadges.length > 0 && (
          <View style={styles.achievementCard}>
            <Text style={styles.sectionTitle}>Awaiting Approval</Text>

            {pendingBadges.map((item) => (
              <View key={item.id} style={styles.pendingBadgeRow}>
                <Ionicons name="time-outline" size={21} color="#A15C00" />
                <Text style={styles.pendingBadgeText}>
                  {item.badge.name} · Pending
                </Text>
              </View>
            ))}
          </View>
        )}

        {nextBadge ? (
          <View style={styles.achievementCard}>
            <Text style={styles.sectionTitle}>
              Next Badge: {nextBadge.name}
            </Text>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${badgeProgress * 100}%` },
                ]}
              />
            </View>

            <Text style={styles.muted}>
              {sellerPoints}/{nextBadge.points} points · {completedSales}/
              {nextBadge.transactions} completed sales
            </Text>
          </View>
        ) : pendingBadges.length === 0 ? (
          <View style={styles.achievementCard}>
            <Text style={styles.muted}>
              All seller badge targets have been reached.
            </Text>
          </View>
        ) : null}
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
    flex: 1,
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xl,
    color: theme.colors.text,
  },
  subtitle: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  achievementCard: {
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  sellerStats: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: theme.spacing.md,
  },
  sellerStatItem: {
    alignItems: "center",
    gap: theme.spacing.xs,
  },
  sellerStatValue: {
    fontFamily: theme.fonts.display,
    fontSize: 28,
    color: theme.colors.primary,
  },
  muted: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
  },
  badgeInfo: {
    flex: 1,
    gap: 3,
  },
  badgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
  },
  badgeDescription: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
  },
  pendingBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radius.sm,
    backgroundColor: "#FFF3D6",
    borderWidth: 1,
    borderColor: "#D69A32",
  },
  pendingBadgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: "#A15C00",
  },
  progressTrack: {
    height: 9,
    borderRadius: 10,
    backgroundColor: theme.colors.background,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 10,
    backgroundColor: theme.colors.primary,
  },
});
