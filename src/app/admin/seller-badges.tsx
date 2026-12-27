import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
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
  seller_id: string;
  badge_id: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  admin_note: string | null;
  badge: SellerBadge;
};

type SellerProfile = {
  id: string;
  full_name: string | null;
};

type SellerStats = {
  total_points: number;
  completed_transactions: number;
};

export default function SellerBadgesScreen() {
  const { isAdmin, loading: authLoading, session } = useAuth();
  const router = useRouter();

  const [applications, setApplications] = useState<BadgeApplication[]>([]);
  const [sellerProfiles, setSellerProfiles] = useState<
    Record<string, SellerProfile>
  >({});
  const [sellerStats, setSellerStats] = useState<Record<string, SellerStats>>(
    {},
  );
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<
    "pending" | "approved" | "rejected" | "all"
  >("pending");

  const loadApplications = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("seller_badge_applications")
        .select(
          `
          id,
          seller_id,
          badge_id,
          status,
          created_at,
          admin_note,
          badge:seller_badges (
            id,
            name,
            description,
            points_required,
            transactions_required
          )
        `,
        )
        .order("created_at", { ascending: false });

      if (error) throw error;

      const rows = (data ?? [])
        .map((item: any): BadgeApplication | null => {
          const badge = Array.isArray(item.badge) ? item.badge[0] : item.badge;

          if (!badge) return null;

          return {
            ...item,
            badge,
          } as BadgeApplication;
        })
        .filter((item): item is BadgeApplication => item !== null);

      setApplications(rows);

      const sellerIds = [...new Set(rows.map((item) => item.seller_id))];

      if (sellerIds.length === 0) {
        setSellerProfiles({});
        setSellerStats({});
        return;
      }

      const [profilesResult, statsResults] = await Promise.all([
        supabase.from("profiles").select("id, full_name").in("id", sellerIds),

        Promise.all(
          sellerIds.map(async (sellerId) => {
            const { data, error } = await supabase.rpc(
              "get_admin_seller_stats",
              { p_seller_id: sellerId },
            );

            if (error) throw error;

            return {
              sellerId,
              stats: data?.[0] ?? {
                total_points: 0,
                completed_transactions: 0,
              },
            };
          }),
        ),
      ]);

      if (profilesResult.error) throw profilesResult.error;

      const profileMap: Record<string, SellerProfile> = {};
      (profilesResult.data ?? []).forEach((profile) => {
        profileMap[profile.id] = profile;
      });

      const statsMap: Record<string, SellerStats> = {};
      statsResults.forEach(({ sellerId, stats }) => {
        statsMap[sellerId] = {
          total_points: Number(stats.total_points),
          completed_transactions: Number(stats.completed_transactions),
        };
      });

      setSellerProfiles(profileMap);
      setSellerStats(statsMap);
    } catch (error) {
      Alert.alert(
        "Unable to load applications",
        error instanceof Error ? error.message : "Something went wrong.",
      );
    }
  }, []);

  useEffect(() => {
    if (!authLoading && isAdmin) {
      void (async () => {
        setLoading(true);
        await loadApplications();
        setLoading(false);
      })();
    }
  }, [authLoading, isAdmin, loadApplications]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadApplications();
    setRefreshing(false);
  };

  const handleDecision = (
    application: BadgeApplication,
    decision: "approved" | "rejected",
  ) => {
    if (!session?.user.id) {
      Alert.alert("Error", "Admin session not found.");
      return;
    }

    const note = adminNotes[application.id]?.trim() ?? "";

    Alert.alert(
      decision === "approved" ? "Approve badge?" : "Reject badge?",
      `Are you sure you want to ${decision} ${application.badge.name} for this seller?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: decision === "approved" ? "Approve" : "Reject",
          style: decision === "rejected" ? "destructive" : "default",
          onPress: () => {
            void saveDecision(application, decision, note);
          },
        },
      ],
    );
  };

  const saveDecision = async (
    application: BadgeApplication,
    decision: "approved" | "rejected",
    note: string,
  ) => {
    if (!session?.user.id) return;

    setSavingId(application.id);

    try {
      const { data, error } = await supabase
        .from("seller_badge_applications")
        .update({
          status: decision,
          reviewed_by: session.user.id,
          reviewed_at: new Date().toISOString(),
          admin_note: note || null,
        })
        .eq("id", application.id)
        .eq("status", "pending")
        .select("id");

      if (error) throw error;

      if (!data || data.length === 0) {
        throw new Error(
          "Application was not updated. It may already have been reviewed, or your admin permission is missing.",
        );
      }

      Alert.alert("Success", `Seller badge application ${decision}.`);

      await loadApplications();
    } catch (error) {
      Alert.alert(
        "Unable to update application",
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setSavingId(null);
    }
  };

  if (authLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!isAdmin) {
    return <Redirect href="/" />;
  }

  const filteredApplications = applications.filter(
    (item) => filter === "all" || item.status === filter,
  );

  const pendingCount = applications.filter(
    (item) => item.status === "pending",
  ).length;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={undefined}
      >
        {/* Top navigation */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={19} color={theme.colors.text} />
          </TouchableOpacity>

          <Text style={styles.topBarLabel}>ADMIN PANEL</Text>

          <View style={styles.adminIndicator}>
            <Ionicons
              name="shield-checkmark"
              size={14}
              color={theme.colors.success}
            />
            <Text style={styles.adminIndicatorText}>Admin</Text>
          </View>
        </View>

        {/* Page heading */}
        <View style={styles.pageHeading}>
          <Text style={styles.pageTitle}>Seller Badges</Text>
          <Text style={styles.pageSubtitle}>
            Review and manage seller badge applications.
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Pending applications</Text>
          <Text style={styles.summaryNumber}>{pendingCount}</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {(["pending", "approved", "rejected", "all"] as const).map((item) => (
            <TouchableOpacity
              key={item}
              style={[
                styles.filterButton,
                filter === item && styles.filterButtonActive,
              ]}
              onPress={() => setFilter(item)}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === item && styles.filterTextActive,
                ]}
              >
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TouchableOpacity
          style={styles.refreshButton}
          onPress={() => void onRefresh()}
          disabled={refreshing}
        >
          {refreshing ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : (
            <>
              <Ionicons
                name="refresh-outline"
                size={18}
                color={theme.colors.primary}
              />
              <Text style={styles.refreshText}>Refresh applications</Text>
            </>
          )}
        </TouchableOpacity>

        {loading ? (
          <ActivityIndicator
            size="large"
            color={theme.colors.primary}
            style={{ marginTop: 40 }}
          />
        ) : filteredApplications.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons
              name="ribbon-outline"
              size={42}
              color={theme.colors.textMuted}
            />
            <Text style={styles.emptyTitle}>No applications found</Text>
            <Text style={styles.emptyText}>
              There are no {filter === "all" ? "" : filter} badge applications.
            </Text>
          </View>
        ) : (
          filteredApplications.map((application) => {
            const profile = sellerProfiles[application.seller_id];
            const stats = sellerStats[application.seller_id];
            const isSaving = savingId === application.id;

            return (
              <View key={application.id} style={styles.applicationCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.badgeIcon}>
                    <Ionicons
                      name="ribbon"
                      size={24}
                      color={theme.colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.badgeName}>
                      {application.badge.name}
                    </Text>
                    <Text style={styles.badgeDescription}>
                      {application.badge.description ??
                        "Seller achievement badge"}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.statusBadge,
                      application.status === "approved"
                        ? styles.approved
                        : application.status === "rejected"
                          ? styles.rejected
                          : styles.pending,
                    ]}
                  >
                    {application.status.toUpperCase()}
                  </Text>
                </View>

                <View style={styles.divider} />

                <Text style={styles.sellerName}>
                  {profile?.full_name || "Unknown seller"}
                </Text>
                <Text style={styles.sellerId}>
                  Seller ID: {application.seller_id}
                </Text>

                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Text style={styles.statValue}>
                      {stats?.total_points ?? "—"}
                    </Text>
                    <Text style={styles.statLabel}>Total Points</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statValue}>
                      {stats?.completed_transactions ?? "—"}
                    </Text>
                    <Text style={styles.statLabel}>Completed Sales</Text>
                  </View>
                </View>

                <View style={styles.requirements}>
                  <Text style={styles.requirementTitle}>
                    Badge requirements
                  </Text>
                  <Text style={styles.requirementText}>
                    {application.badge.points_required} points ·{" "}
                    {application.badge.transactions_required} completed sales
                  </Text>
                </View>

                <Text style={styles.dateText}>
                  Applied: {new Date(application.created_at).toLocaleString()}
                </Text>

                {application.status === "pending" ? (
                  <>
                    <Text style={styles.fieldLabel}>Admin note (optional)</Text>
                    <TextInput
                      style={styles.noteInput}
                      value={adminNotes[application.id] ?? ""}
                      onChangeText={(value) =>
                        setAdminNotes((current) => ({
                          ...current,
                          [application.id]: value,
                        }))
                      }
                      placeholder="Add a note about your decision..."
                      placeholderTextColor={theme.colors.textMuted}
                      multiline
                      maxLength={1000}
                      textAlignVertical="top"
                    />

                    <View style={styles.actions}>
                      <TouchableOpacity
                        style={[
                          styles.actionButton,
                          styles.approveButton,
                          isSaving && styles.disabled,
                        ]}
                        disabled={isSaving}
                        onPress={() => handleDecision(application, "approved")}
                      >
                        {isSaving ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <>
                            <Ionicons
                              name="checkmark-circle-outline"
                              size={18}
                              color="#FFFFFF"
                            />
                            <Text style={styles.actionText}>Approve</Text>
                          </>
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.actionButton,
                          styles.rejectButton,
                          isSaving && styles.disabled,
                        ]}
                        disabled={isSaving}
                        onPress={() => handleDecision(application, "rejected")}
                      >
                        <Ionicons
                          name="close-circle-outline"
                          size={18}
                          color="#FFFFFF"
                        />
                        <Text style={styles.actionText}>Reject</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                ) : (
                  <View style={styles.reviewedNote}>
                    <Text style={styles.requirementTitle}>Admin note</Text>
                    <Text style={styles.requirementText}>
                      {application.admin_note || "No note provided."}
                    </Text>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  topBarLabel: {
    flex: 1,
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
    letterSpacing: 1.2,
    color: theme.colors.textMuted,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  adminIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: theme.colors.successSoft,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
  },
  adminIndicatorText: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.success,
  },
  pageHeading: {
    marginBottom: theme.spacing.lg,
    gap: 5,
  },
  pageTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontFamily: theme.fonts.display,
    color: theme.colors.text,
    letterSpacing: -0.8,
  },
  pageSubtitle: {
    fontSize: theme.font.sm,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  headerIcon: {
    width: 50,
    height: 50,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.bodyBold,
    letterSpacing: 1,
  },
  title: {
    fontSize: theme.font.xl,
    color: theme.colors.text,
    fontFamily: theme.fonts.heading,
  },
  subtitle: {
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    marginTop: 2,
  },
  summaryCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
  summaryLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.body,
  },
  summaryNumber: {
    color: theme.colors.text,
    fontSize: 32,
    fontFamily: theme.fonts.display,
    marginTop: theme.spacing.xs,
  },
  filters: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.md,
  },
  filterButton: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
  },
  filterButtonActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  filterText: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.textMuted,
  },
  filterTextActive: {
    color: theme.colors.white,
  },
  refreshButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  refreshText: {
    color: theme.colors.primary,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
  },
  applicationCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    ...theme.shadow.card,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  badgeIcon: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeName: {
    color: theme.colors.text,
    fontSize: theme.font.md,
    fontFamily: theme.fonts.bodyBold,
  },
  badgeDescription: {
    color: theme.colors.textMuted,
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.body,
    marginTop: 3,
  },
  statusBadge: {
    overflow: "hidden",
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    fontSize: 9,
    fontFamily: theme.fonts.bodyBold,
  },
  pending: {
    color: "#A15C00",
    backgroundColor: "#FFF3D6",
  },
  approved: {
    color: theme.colors.success,
    backgroundColor: theme.colors.successSoft,
  },
  rejected: {
    color: theme.colors.danger,
    backgroundColor: theme.colors.dangerSoft,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.border,
    marginVertical: theme.spacing.md,
  },
  sellerName: {
    fontSize: theme.font.md,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
  },
  sellerId: {
    fontSize: 10,
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    marginTop: 3,
  },
  statsRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  statBox: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
  },
  statValue: {
    fontSize: theme.font.xl,
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
  },
  statLabel: {
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    marginTop: 3,
  },
  requirements: {
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  requirementTitle: {
    fontSize: theme.font.xs,
    color: theme.colors.primaryDark,
    fontFamily: theme.fonts.bodyBold,
    marginBottom: 4,
  },
  requirementText: {
    fontSize: theme.font.sm,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
  },
  dateText: {
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    marginTop: theme.spacing.md,
  },
  fieldLabel: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  noteInput: {
    minHeight: 80,
    backgroundColor: theme.colors.background,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.body,
    color: theme.colors.text,
  },
  actions: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
  },
  approveButton: {
    backgroundColor: theme.colors.success,
  },
  rejectButton: {
    backgroundColor: theme.colors.danger,
  },
  actionText: {
    color: "#FFFFFF",
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.bodyBold,
  },
  disabled: {
    opacity: 0.5,
  },
  reviewedNote: {
    backgroundColor: theme.colors.background,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.md,
  },
  emptyState: {
    alignItems: "center",
    padding: theme.spacing.xxl,
  },
  emptyTitle: {
    fontSize: theme.font.md,
    fontFamily: theme.fonts.heading,
    color: theme.colors.text,
    marginTop: theme.spacing.md,
  },
  emptyText: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
    textAlign: "center",
  },
});
