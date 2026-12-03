import { Button } from "@/components/Button";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { signOut } from "@/lib/auth";
import { getAuthErrorMessage } from "@/lib/errors";
import {
  deleteListing,
  fetchMyListings,
  fetchMyProfile,
  MyListing,
  MyProfile,
  setListingStatus,
} from "@/lib/listings";
import { toast } from "@/lib/toast";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const STATUS_LABEL = {
  active: "Active",
  sold: "Sold",
  hidden: "Hidden",
} as const;

export default function Profile() {
  const { session } = useAuth();
  const router = useRouter();
  const userId = session?.user.id;

  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [listings, setListings] = useState<MyListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const [p, l] = await Promise.all([
        fetchMyProfile(),
        fetchMyListings(userId),
      ]);
      setProfile(p);
      setListings(l);
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  const toggleSold = async (item: MyListing) => {
    const next = item.status === "sold" ? "active" : "sold";
    setBusyId(item.id);
    try {
      await setListingStatus(item.id, next);
      setListings((prev) =>
        prev.map((l) => (l.id === item.id ? { ...l, status: next } : l)),
      );
      toast.success(next === "sold" ? "Marked as sold" : "Listing reactivated");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = (item: MyListing) => {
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
              await deleteListing(item.id, item.images);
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

  const confirmLogout = () => {
    Alert.alert("Log out?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: () => signOut() },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  const name = profile?.full_name ?? "User";
  const activeCount = listings.filter((l) => l.status === "active").length;
  const soldCount = listings.filter((l) => l.status === "sold").length;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* Kad profil */}
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.avatar}>
              {profile?.avatar_url ? (
                <Image
                  source={{ uri: profile.avatar_url }}
                  style={styles.avatarImg}
                />
              ) : (
                <Text style={styles.avatarText}>
                  {name.charAt(0).toUpperCase()}
                </Text>
              )}
            </View>

            <Pressable
              onPress={() => router.push("/edit-profile")}
              style={styles.editBtn}
              hitSlop={8}
            >
              <Text style={styles.editText}>Edit</Text>
            </Pressable>
          </View>

          <View style={styles.nameRow}>
            <Text style={styles.name}>{name}</Text>
          </View>
          <Text style={styles.email}>{session?.user.email}</Text>

          {!!profile?.phone && (
            <Text style={styles.email}>{profile.phone}</Text>
          )}

          {profile?.is_student_verified ? (
            <View style={styles.verified}>
              <Ionicons
                name="school-outline"
                size={14}
                color={theme.colors.primaryDark}
              />
              <Text style={styles.verifiedText}>
                {profile.university ?? "Student verified"}
              </Text>
            </View>
          ) : (
            <View style={styles.unverified}>
              <Text style={styles.unverifiedText}>Not verified as student</Text>
            </View>
          )}

          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{activeCount}</Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.stat}>
              <Text style={styles.statNum}>{soldCount}</Text>
              <Text style={styles.statLabel}>Sold</Text>
            </View>
          </View>
        </View>

        <Pressable onPress={() => router.push("/blocked-users")} hitSlop={8}>
          <Text style={styles.editText}>Blocked users</Text>
        </Pressable>

        {/* My Listing */}
        <Text style={styles.section}>My Listings</Text>

        {listings.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons
              name="pricetags-outline"
              size={40}
              color={theme.colors.disabled}
            />
            <Text style={styles.emptyText}>
              You haven't listed anything yet
            </Text>
          </View>
        ) : (
          listings.map((item) => {
            const busy = busyId === item.id;
            return (
              <View
                key={item.id}
                style={[styles.row, busy && { opacity: 0.5 }]}
              >
                <Pressable
                  style={styles.rowMain}
                  onPress={() =>
                    router.push({
                      pathname: "/listing/[id]",
                      params: { id: item.id },
                    })
                  }
                >
                  {item.images[0] ? (
                    <Image
                      source={{ uri: item.images[0] }}
                      style={styles.thumb}
                    />
                  ) : (
                    <View style={[styles.thumb, styles.thumbEmpty]}>
                      <Ionicons
                        name="image-outline"
                        size={22}
                        color={theme.colors.textMuted}
                      />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.rowPrice}>
                      RM {Number(item.price).toFixed(2)}
                    </Text>
                    <Text
                      style={[
                        styles.rowStatus,
                        item.status === "sold" && {
                          color: theme.colors.danger,
                        },
                        item.status === "active" && {
                          color: theme.colors.success,
                        },
                      ]}
                    >
                      {STATUS_LABEL[item.status]}
                    </Text>
                  </View>
                </Pressable>

                <View style={styles.actions}>
                  <Pressable
                    disabled={busy}
                    onPress={() => toggleSold(item)}
                    style={styles.actionBtn}
                    hitSlop={6}
                  >
                    <Ionicons
                      name={
                        item.status === "sold"
                          ? "refresh-outline"
                          : "checkmark-done-outline"
                      }
                      size={20}
                      color={theme.colors.text}
                    />
                  </Pressable>
                  <Pressable
                    disabled={busy}
                    onPress={() => confirmDelete(item)}
                    style={styles.actionBtn}
                    hitSlop={6}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={20}
                      color={theme.colors.danger}
                    />
                  </Pressable>
                </View>
              </View>
            );
          })
        )}

        <View style={{ marginTop: theme.spacing.lg }}>
          <Button
            title="Log keluar"
            variant="outline"
            onPress={confirmLogout}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1.5,
    borderColor: theme.colors.text,
    padding: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.text,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImg: { width: "100%", height: "100%" },
  avatarText: {
    fontFamily: theme.fonts.display,
    color: theme.colors.surface,
    fontSize: 32,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: theme.spacing.xs,
  },
  name: {
    fontFamily: theme.fonts.display,
    fontSize: 26,
    letterSpacing: -0.8,
    color: theme.colors.text,
  },
  email: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  verified: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.colors.accent,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: 2,
  },
  verifiedText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: theme.colors.text,
  },
  unverified: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: 2,
  },
  unverifiedText: {
    fontFamily: theme.fonts.body,
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  stats: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  stat: { flex: 1 },
  statNum: {
    fontFamily: theme.fonts.display,
    fontSize: 32,
    letterSpacing: -1,
    color: theme.colors.text,
  },
  statLabel: {
    fontFamily: theme.fonts.body,
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  divider: {
    width: 1,
    height: 36,
    backgroundColor: theme.colors.border,
    marginRight: theme.spacing.lg,
  },
  section: {
    fontFamily: theme.fonts.heading,
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: theme.colors.text,
    marginTop: theme.spacing.md,
  },
  empty: {
    alignItems: "center",
    paddingVertical: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  emptyText: { fontFamily: theme.fonts.body, color: theme.colors.textMuted },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  rowMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  thumb: { width: 60, height: 72, borderRadius: theme.radius.sm },
  thumbEmpty: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primarySoft,
  },
  rowTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  rowPrice: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  rowStatus: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: theme.colors.textMuted,
  },
  actions: { flexDirection: "row", gap: theme.spacing.xs },
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: theme.radius.sm,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  editBtn: {
    borderWidth: 1.5,
    borderColor: theme.colors.text,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
  },
  editText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
});
