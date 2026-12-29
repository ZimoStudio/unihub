import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { AdminModerationUser, searchAdminUsers } from "@/lib/safety";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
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

type AccountStatus = "active" | "read_only" | "blocked";
type SearchCategory =
  | "name"
  | "matric"
  | "student_email"
  | "login_email"
  | "phone"
  | "user_id";

const SEARCH_OPTIONS: { label: string; value: SearchCategory }[] = [
  { label: "Name", value: "name" },
  { label: "Matric Number", value: "matric" },
  { label: "Student Email", value: "student_email" },
  { label: "Login Email", value: "login_email" },
  { label: "Phone Number", value: "phone" },
  { label: "User ID", value: "user_id" },
];

const STATUS_OPTIONS: {
  value: AccountStatus;
  label: string;
  description: string;
}[] = [
  {
    value: "active",
    label: "Active",
    description: "Restore normal account access.",
  },
  {
    value: "read_only",
    label: "Read Only",
    description: "Can view UniHub but cannot perform normal actions.",
  },
  {
    value: "blocked",
    label: "Blocked",
    description: "Prevent the user from logging in.",
  },
];

export default function AccountModerationScreen() {
  const { isAdmin, loading: authLoading } = useAuth();
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<AdminModerationUser[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | AccountStatus>(
    "all",
  );
  const [selectedUser, setSelectedUser] = useState<AdminModerationUser | null>(
    null,
  );

  const [searching, setSearching] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [saving, setSaving] = useState(false);

  const [status, setStatus] = useState<AccountStatus>("read_only");
  const [reason, setReason] = useState("");
  const [expiry, setExpiry] = useState("");
  const [searchCategory, setSearchCategory] = useState<SearchCategory>("name");

  const [categoryOpen, setCategoryOpen] = useState(false);

  const filteredUsers = users.filter((user) => {
    if (statusFilter === "all") return true;
    return user.status === statusFilter;
  });

  const handleSearch = async () => {
    if (query.trim().length < 2) {
      Alert.alert("Search required", "Enter at least 2 characters to search.");
      return;
    }

    setSearching(true);
    setSelectedUser(null);
    setHasMore(false);
    setNextOffset(0);
    setStatusFilter("all");

    try {
      const results = await searchAdminUsers(query.trim(), searchCategory, 0);

      setUsers(results.users);
      setHasMore(results.has_more);
      setNextOffset(results.next_offset);
    } catch (error) {
      Alert.alert(
        "Search failed",
        error instanceof Error ? error.message : "Unable to search users.",
      );
    } finally {
      setSearching(false);
    }
  };

  const handleLoadMore = async () => {
    if (loadingMore || searching || !hasMore) return;

    setLoadingMore(true);

    try {
      const results = await searchAdminUsers(
        query.trim(),
        searchCategory,
        nextOffset,
      );

      setUsers((currentUsers) => {
        const existingIds = new Set(currentUsers.map((user) => user.id));

        return [
          ...currentUsers,
          ...results.users.filter((user) => !existingIds.has(user.id)),
        ];
      });

      setHasMore(results.has_more);
      setNextOffset(results.next_offset);
    } catch (error) {
      Alert.alert(
        "Unable to load more",
        error instanceof Error ? error.message : "Unable to load more users.",
      );
    } finally {
      setLoadingMore(false);
    }
  };

  const selectUser = (user: AdminModerationUser) => {
    setSelectedUser(user);
    setStatus(user.status);
    setReason(user.reason ?? "");
    setExpiry(user.suspended_until ?? "");
  };

  function isFutureDate(value: string) {
    const timestamp = new Date(value).getTime();
    return Number.isFinite(timestamp) && timestamp > Date.now();
  }

  const handleModeration = async () => {
    if (!selectedUser) return;

    const cleanReason = reason.trim();
    const cleanExpiry = expiry.trim();

    if (status !== "active" && !cleanReason) {
      Alert.alert(
        "Reason required",
        "Please provide a reason for this moderation action.",
      );
      return;
    }

    if (status === "read_only" && cleanExpiry) {
      if (!isFutureDate(cleanExpiry)) {
        Alert.alert(
          "Invalid expiry",
          "Enter a valid future date and time in ISO format, or leave it empty for indefinite read-only access.",
        );
        return;
      }
    }

    const actionLabel =
      status === "active"
        ? "restore this account"
        : status === "read_only"
          ? "place this account in read-only mode"
          : "block this account";

    Alert.alert(
      "Confirm moderation",
      `Are you sure you want to ${actionLabel}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          style: status === "blocked" ? "destructive" : "default",
          onPress: () => {
            void saveModeration();
          },
        },
      ],
    );
  };

  const saveModeration = async () => {
    if (!selectedUser) return;

    setSaving(true);

    try {
      const { data, error } = await supabase.functions.invoke(
        "admin-manage-account",
        {
          body: {
            user_id: selectedUser.id,
            status,
            reason: status === "active" ? "" : reason.trim(),
            suspended_until:
              status === "read_only" && expiry.trim() ? expiry.trim() : null,
          },
        },
      );

      if (error) throw error;

      if (data?.error) {
        throw new Error(data.error);
      }

      Alert.alert(
        "Success",
        `Account status updated to ${status.replace("_", " ")}.`,
      );

      const updatedUser: AdminModerationUser = {
        ...selectedUser,
        status,
        reason: status === "active" ? null : reason.trim(),
        suspended_until:
          status === "read_only" && expiry.trim()
            ? new Date(expiry.trim()).toISOString()
            : null,
      };

      setSelectedUser(updatedUser);

      setUsers((current) =>
        current.map((user) =>
          user.id === updatedUser.id ? updatedUser : user,
        ),
      );
    } catch (error) {
      Alert.alert(
        "Moderation failed",
        error instanceof Error ? error.message : "Unable to update account.",
      );
    } finally {
      setSaving(false);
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

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Top Navigation */}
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

        {/* Page Heading */}
        <View style={styles.pageHeading}>
          <Text style={styles.pageTitle}>Account Moderation</Text>
          <Text style={styles.pageSubtitle}>
            Search users and manage account access.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Find a user</Text>

          <TouchableOpacity
            style={styles.categoryDropdown}
            onPress={() => setCategoryOpen((current) => !current)}
            activeOpacity={0.8}
          >
            <View>
              <Text style={styles.categoryLabel}>Search category</Text>
              <Text style={styles.categoryValue}>
                {
                  SEARCH_OPTIONS.find(
                    (option) => option.value === searchCategory,
                  )?.label
                }
              </Text>
            </View>

            <Ionicons
              name={categoryOpen ? "chevron-up" : "chevron-down"}
              size={20}
              color={theme.colors.text}
            />
          </TouchableOpacity>

          {categoryOpen && (
            <View style={styles.categoryOptions}>
              {SEARCH_OPTIONS.map((option) => {
                const selected = searchCategory === option.value;

                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.categoryOption,
                      selected && styles.categoryOptionSelected,
                    ]}
                    onPress={() => {
                      setSearchCategory(option.value);
                      setCategoryOpen(false);
                      setUsers([]);
                      setSelectedUser(null);
                      setQuery("");
                    }}
                  >
                    <Text
                      style={[
                        styles.categoryOptionText,
                        selected && styles.categoryOptionTextSelected,
                      ]}
                    >
                      {option.label}
                    </Text>

                    {selected && (
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={theme.colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <TextInput
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            placeholder={`Enter ${
              SEARCH_OPTIONS.find((option) => option.value === searchCategory)
                ?.label
            }...`}
            placeholderTextColor={theme.colors.textMuted}
            returnKeyType="search"
            onSubmitEditing={() => void handleSearch()}
            autoCapitalize="none"
          />

          <TouchableOpacity
            style={[styles.primaryButton, searching && styles.disabled]}
            disabled={searching}
            onPress={() => void handleSearch()}
          >
            {searching ? (
              <ActivityIndicator color={theme.colors.white} />
            ) : (
              <>
                <Ionicons
                  name="search-outline"
                  size={18}
                  color={theme.colors.white}
                />
                <Text style={styles.buttonText}>Search Users</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {users.length > 0 && (
          <View style={styles.resultsSection}>
            <Text style={styles.sectionTitle}>
              Search results ({filteredUsers.length}/{users.length})
            </Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterContainer}
            >
              {(
                [
                  { value: "all", label: "All" },
                  { value: "active", label: "Active" },
                  { value: "read_only", label: "Read Only" },
                  { value: "blocked", label: "Blocked" },
                ] as const
              ).map((option) => {
                const active = statusFilter === option.value;

                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                    onPress={() => setStatusFilter(option.value)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {filteredUsers.map((user) => {
              const selected = selectedUser?.id === user.id;

              return (
                <View key={user.id} style={styles.userResultContainer}>
                  <TouchableOpacity
                    style={[
                      styles.userCard,
                      selected && styles.userCardSelected,
                    ]}
                    onPress={() => {
                      if (selected) {
                        setSelectedUser(null);
                      } else {
                        selectUser(user);
                      }
                    }}
                  >
                    <View style={styles.userAvatar}>
                      <Ionicons
                        name="person"
                        size={22}
                        color={theme.colors.primary}
                      />
                    </View>

                    <View style={styles.userInfo}>
                      <Text style={styles.userName}>
                        {user.full_name || "Unnamed user"}
                      </Text>
                      <Text style={styles.userEmail}>
                        Login: {user.email || "No email available"}
                      </Text>

                      <Text style={styles.userEmail}>
                        Student: {user.student_email || "Not verified"}
                      </Text>

                      <Text style={styles.userEmail}>
                        Phone: {user.phone || "Not provided"}
                      </Text>

                      <Text style={styles.userId} numberOfLines={1}>
                        ID: {user.id}
                      </Text>
                    </View>

                    <View style={styles.userRight}>
                      <Text
                        style={[
                          styles.statusBadge,
                          user.status === "active"
                            ? styles.activeBadge
                            : user.status === "read_only"
                              ? styles.readOnlyBadge
                              : styles.blockedBadge,
                        ]}
                      >
                        {user.status.replace("_", " ").toUpperCase()}
                      </Text>

                      <Ionicons
                        name={selected ? "radio-button-on" : "radio-button-off"}
                        size={20}
                        color={theme.colors.primary}
                      />
                    </View>
                  </TouchableOpacity>

                  {selected && selectedUser && (
                    <View style={styles.inlineManageCard}>
                      <Text style={styles.sectionTitle}>Manage account</Text>

                      <Text style={styles.selectedName}>
                        {selectedUser.full_name || "Unnamed user"}
                      </Text>

                      <View style={styles.selectedUserInfo}>
                        <Text style={styles.userEmail}>
                          Login email: {selectedUser.email || "Not available"}
                        </Text>

                        <Text style={styles.userEmail}>
                          Student email:{" "}
                          {selectedUser.student_email || "Not verified"}
                        </Text>

                        <Text style={styles.userEmail}>
                          Matric number:{" "}
                          {selectedUser.student_email?.split("@")[0] ||
                            "Not available"}
                        </Text>

                        <Text style={styles.userEmail}>
                          Phone: {selectedUser.phone || "Not provided"}
                        </Text>

                        <Text style={styles.userId}>
                          User ID: {selectedUser.id}
                        </Text>
                      </View>

                      <Text style={styles.fieldLabel}>Account status</Text>

                      {STATUS_OPTIONS.map((option) => {
                        const active = status === option.value;

                        return (
                          <TouchableOpacity
                            key={option.value}
                            style={[
                              styles.statusOption,
                              active && styles.statusOptionActive,
                            ]}
                            onPress={() => setStatus(option.value)}
                          >
                            <View style={styles.optionTextContainer}>
                              <Text
                                style={[
                                  styles.optionTitle,
                                  active && styles.optionTitleActive,
                                ]}
                              >
                                {option.label}
                              </Text>
                              <Text style={styles.optionDescription}>
                                {option.description}
                              </Text>
                            </View>

                            <Ionicons
                              name={
                                active ? "radio-button-on" : "radio-button-off"
                              }
                              size={20}
                              color={
                                active
                                  ? theme.colors.primary
                                  : theme.colors.textMuted
                              }
                            />
                          </TouchableOpacity>
                        );
                      })}

                      {status !== "active" && (
                        <>
                          <Text style={styles.fieldLabel}>Reason</Text>
                          <TextInput
                            style={styles.input}
                            value={reason}
                            onChangeText={setReason}
                            placeholder="Explain why this account is being moderated..."
                            placeholderTextColor={theme.colors.textMuted}
                            multiline
                            maxLength={1000}
                            textAlignVertical="top"
                          />
                          <Text style={styles.characterCount}>
                            {reason.length}/1000
                          </Text>
                        </>
                      )}

                      {status === "read_only" && (
                        <>
                          <Text style={styles.fieldLabel}>
                            Expiry date (optional)
                          </Text>
                          <TextInput
                            style={styles.input}
                            value={expiry}
                            onChangeText={setExpiry}
                            placeholder="2027-01-30T12:00:00+08:00"
                            placeholderTextColor={theme.colors.textMuted}
                            autoCapitalize="none"
                          />
                          <Text style={styles.helperText}>
                            Use ISO date/time format with timezone, e.g.
                            2027-01-30T12:00:00+08:00. Leave empty for
                            indefinite read-only access.
                          </Text>
                        </>
                      )}

                      <TouchableOpacity
                        style={[
                          styles.saveButton,
                          status === "blocked" && styles.blockButton,
                          saving && styles.disabled,
                        ]}
                        disabled={saving}
                        onPress={() => void handleModeration()}
                      >
                        {saving ? (
                          <ActivityIndicator color={theme.colors.white} />
                        ) : (
                          <>
                            <Ionicons
                              name={
                                status === "active"
                                  ? "checkmark-circle-outline"
                                  : status === "blocked"
                                    ? "ban-outline"
                                    : "eye-off-outline"
                              }
                              size={19}
                              color={theme.colors.white}
                            />
                            <Text style={styles.buttonText}>
                              {status === "active"
                                ? "Restore Account"
                                : status === "blocked"
                                  ? "Block Account"
                                  : "Apply Read-Only"}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}
            {filteredUsers.length === 0 && (
              <View style={styles.emptyState}>
                <Ionicons
                  name="people-outline"
                  size={32}
                  color={theme.colors.textMuted}
                />
                <Text style={styles.emptyText}>
                  No {statusFilter.replace("_", " ")} accounts found.
                </Text>
              </View>
            )}
            {hasMore && (
              <TouchableOpacity
                style={styles.loadMoreButton}
                onPress={() => void handleLoadMore()}
                disabled={loadingMore || searching}
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.loadMoreButtonText}>Load More</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        )}

        {!searching && query.trim().length >= 2 && users.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons
              name="search-outline"
              size={32}
              color={theme.colors.textMuted}
            />
            <Text style={styles.emptyText}>No users found.</Text>
          </View>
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
    backgroundColor: theme.colors.background,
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
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
    ...theme.shadow.card,
  },
  sectionTitle: {
    fontSize: theme.font.md,
    fontFamily: theme.fonts.heading,
    color: theme.colors.text,
    marginBottom: theme.spacing.md,
  },
  categoryDropdown: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: theme.colors.background,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  categoryOptions: {
    backgroundColor: theme.colors.surface,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.md,
    overflow: "hidden",
  },
  categoryOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: theme.spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  input: {
    minHeight: 48,
    backgroundColor: theme.colors.background,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.body,
    color: theme.colors.text,
  },
  primaryButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.md,
  },
  resultsSection: {
    marginBottom: theme.spacing.xl,
  },
  filterContainer: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.md,
  },
  filterChip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  userResultContainer: {
    marginBottom: theme.spacing.md,
  },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    marginBottom: 0,
  },
  userCardSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primarySoft,
  },
  userAvatar: {
    width: 42,
    height: 42,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  userInfo: {
    flex: 1,
    minWidth: 0,
  },
  userRight: {
    alignItems: "flex-end",
    gap: theme.spacing.sm,
  },
  inlineManageCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    marginTop: theme.spacing.sm,
    ...theme.shadow.card,
  },
  statusOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.background,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.sm,
  },
  statusOptionActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primarySoft,
  },
  saveButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.xl,
  },
  blockButton: {
    backgroundColor: theme.colors.danger,
  },
  loadMoreButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: theme.spacing.md,
  },
  buttonText: {
    color: theme.colors.white,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
  },
  disabled: {
    opacity: 0.5,
  },
  userName: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
  },
  userEmail: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    marginTop: 3,
  },
  userId: {
    fontSize: 10,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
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
  activeBadge: {
    color: theme.colors.success,
    backgroundColor: theme.colors.successSoft,
  },
  readOnlyBadge: {
    color: "#A15C00",
    backgroundColor: "#FFF3D6",
  },
  blockedBadge: {
    color: theme.colors.danger,
    backgroundColor: theme.colors.dangerSoft,
  },
  emptyState: {
    alignItems: "center",
    padding: theme.spacing.xl,
  },
  emptyText: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.sm,
  },
  selectedName: {
    fontSize: theme.font.md,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
  },
  fieldLabel: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
  },
  optionTitleActive: {
    color: theme.colors.primaryDark,
  },
  optionDescription: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    marginTop: 3,
  },
  characterCount: {
    textAlign: "right",
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
  },
  helperText: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
    lineHeight: 18,
  },
  selectedUserInfo: {
    marginTop: theme.spacing.sm,
    gap: theme.spacing.xs,
  },
  categoryLabel: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
  },

  categoryValue: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
    marginTop: 3,
  },
  categoryOptionSelected: {
    backgroundColor: theme.colors.primarySoft,
  },

  categoryOptionText: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.body,
    color: theme.colors.text,
  },

  categoryOptionTextSelected: {
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.primary,
  },

  filterChipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },

  filterChipText: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.textMuted,
  },

  filterChipTextActive: {
    color: theme.colors.white,
  },

  loadMoreButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
});
