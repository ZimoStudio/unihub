import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import {
  AdminListingDetails,
  AdminListingStatus,
  AdminUserReport,
  fetchAdminListingDetails,
  fetchAdminListingStatuses,
  fetchAdminUserReports,
  moderateListing,
  updateAdminUserReport,
} from "@/lib/safety";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Redirect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ReportStatus = "open" | "reviewing" | "resolved" | "rejected";
type TransactionAction = "none" | "disputed" | "needs_review" | "expired";

type TransactionReport = {
  id: string;
  transaction_id: string;
  reporter_id: string;
  category: string;
  details: string;
  status: ReportStatus;
  resolution: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
};

const FILTERS = ["all", "open", "reviewing", "resolved", "rejected"] as const;

const STATUS_CONFIG: Record<
  ReportStatus,
  { label: string; color: string; background: string }
> = {
  open: {
    label: "Open",
    color: "#A15C00",
    background: "#FFF3D6",
  },
  reviewing: {
    label: "Reviewing",
    color: theme.colors.primary,
    background: theme.colors.primarySoft,
  },
  resolved: {
    label: "Resolved",
    color: theme.colors.success,
    background: theme.colors.successSoft,
  },
  rejected: {
    label: "Rejected",
    color: theme.colors.danger,
    background: theme.colors.dangerSoft,
  },
};

const TRANSACTION_OPTIONS: {
  value: TransactionAction;
  label: string;
}[] = [
  { value: "none", label: "No change" },
  { value: "disputed", label: "Disputed" },
  { value: "needs_review", label: "Needs review" },
  { value: "expired", label: "Expired" },
];

export default function AdminReportsScreen() {
  const { isAdmin, loading: authLoading, session } = useAuth();
  const router = useRouter();

  const [reports, setReports] = useState<TransactionReport[]>([]);
  const [userReports, setUserReports] = useState<AdminUserReport[]>([]);
  const [activeTab, setActiveTab] = useState<"transactions" | "users">(
    "transactions",
  );
  const [selectedUserReport, setSelectedUserReport] = useState<string | null>(
    null,
  );
  const [userAdminNote, setUserAdminNote] = useState("");
  const [savingUserReport, setSavingUserReport] = useState(false);
  const [listingStatuses, setListingStatuses] = useState<
    Record<string, AdminListingStatus>
  >({});
  const [listingDetails, setListingDetails] = useState<
    Record<string, AdminListingDetails>
  >({});
  const [savingListingId, setSavingListingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [selectedReport, setSelectedReport] = useState<string | null>(null);
  const [resolution, setResolution] = useState("");
  const [saving, setSaving] = useState(false);
  const [transactionStatus, setTransactionStatus] =
    useState<TransactionAction>("none");

  const loadReports = useCallback(async () => {
    const { data, error } = await supabase
      .from("transaction_reports")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      Alert.alert("Unable to load reports", error.message);
      return;
    }

    setReports((data ?? []) as TransactionReport[]);
  }, []);

  const loadUserReports = useCallback(async () => {
    try {
      const data = await fetchAdminUserReports();
      setUserReports(data);

      const listingIds = [
        ...new Set(
          data
            .map((report) => report.listing_id)
            .filter((id): id is string => Boolean(id)),
        ),
      ];

      const statuses = await fetchAdminListingStatuses(listingIds);
      setListingStatuses(statuses);
      const details = await fetchAdminListingDetails(listingIds);
      setListingDetails(details);
    } catch (error) {
      console.error("Load user reports error:", error);
      const message =
        typeof error === "object" && error !== null && "message" in error
          ? String(error.message)
          : String(error);
      Alert.alert("Unable to load user reports", message);
    }
  }, []);

  const handleUserReportUpdate = async (
    reportId: string,
    status: "reviewed" | "dismissed",
  ) => {
    if (!session?.user.id) return;

    setSavingUserReport(true);

    try {
      await updateAdminUserReport({
        reportId,
        adminId: session.user.id,
        status,
        adminNote: userAdminNote,
      });

      Alert.alert("Success", "User report updated successfully.");

      setSelectedUserReport(null);
      setUserAdminNote("");

      await loadUserReports();
    } catch (error) {
      Alert.alert(
        "Update failed",
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setSavingUserReport(false);
    }
  };

  useEffect(() => {
    if (authLoading || !isAdmin) return;

    const load = async () => {
      setLoading(true);
      await Promise.all([loadReports(), loadUserReports()]);
      setLoading(false);
    };

    void load();
  }, [authLoading, isAdmin, loadReports, loadUserReports]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadReports(), loadUserReports()]);
    setRefreshing(false);
  };

  const updateReport = async (
    reportId: string,
    status: "reviewing" | "resolved" | "rejected",
  ) => {
    const cleanResolution = resolution.trim();

    if (!cleanResolution) {
      Alert.alert(
        "Resolution required",
        "Please enter an admin note before continuing.",
      );
      return;
    }

    setSaving(true);

    const { error } = await supabase.rpc("admin_resolve_transaction_report", {
      p_report_id: reportId,
      p_report_status: status,
      p_resolution: cleanResolution,
      p_transaction_status:
        status === "reviewing" || transactionStatus === "none"
          ? null
          : transactionStatus,
    });

    setSaving(false);

    if (error) {
      Alert.alert("Update failed", error.message);
      return;
    }

    Alert.alert("Success", "Report has been updated successfully.");

    setSelectedReport(null);
    setResolution("");
    setTransactionStatus("none");

    await loadReports();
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

  const filteredReports =
    filter === "all"
      ? reports
      : reports.filter((report) => report.status === filter);

  const openCount = reports.filter((r) => r.status === "open").length;
  const reviewingCount = reports.filter((r) => r.status === "reviewing").length;
  const resolvedCount = reports.filter((r) => r.status === "resolved").length;
  const rejectedCount = reports.filter((r) => r.status === "rejected").length;

  const renderReport = ({ item }: { item: TransactionReport }) => {
    const isSelected = selectedReport === item.id;
    const status = STATUS_CONFIG[item.status];

    return (
      <View style={styles.reportCard}>
        <View style={styles.reportTop}>
          <View style={styles.categoryIcon}>
            <Ionicons
              name="document-text-outline"
              size={20}
              color={theme.colors.primary}
            />
          </View>

          <View style={styles.reportHeading}>
            <Text style={styles.category}>
              {item.category.replace("_", " ").toUpperCase()}
            </Text>
            <Text style={styles.reportDate}>
              {new Date(item.created_at).toLocaleDateString()}
            </Text>
          </View>

          <View
            style={[styles.statusBadge, { backgroundColor: status.background }]}
          >
            <Text style={[styles.statusText, { color: status.color }]}>
              {status.label}
            </Text>
          </View>
        </View>

        <Text style={styles.detailsHeading}>Report details</Text>
        <Text style={styles.details} numberOfLines={isSelected ? undefined : 3}>
          {item.details}
        </Text>

        <View style={styles.metadata}>
          <View style={styles.metadataRow}>
            <Ionicons
              name="receipt-outline"
              size={15}
              color={theme.colors.textMuted}
            />
            <Text style={styles.metadataText}>
              Transaction: {item.transaction_id.slice(0, 8)}...
            </Text>
          </View>

          <View style={styles.metadataRow}>
            <Ionicons
              name="person-outline"
              size={15}
              color={theme.colors.textMuted}
            />
            <Text style={styles.metadataText}>
              Reporter: {item.reporter_id.slice(0, 8)}...
            </Text>
          </View>
        </View>

        {item.resolution ? (
          <View style={styles.previousResolution}>
            <Text style={styles.resolutionTitle}>Admin note</Text>
            <Text style={styles.resolutionText}>{item.resolution}</Text>
          </View>
        ) : null}

        {item.status !== "resolved" && item.status !== "rejected" && (
          <>
            <TouchableOpacity
              activeOpacity={0.75}
              style={[
                styles.manageButton,
                isSelected && styles.manageButtonActive,
              ]}
              onPress={() => {
                setSelectedReport(isSelected ? null : item.id);
                setResolution("");
                setTransactionStatus("none");
              }}
            >
              <Text style={styles.manageButtonText}>
                {isSelected ? "Hide Actions" : "View Actions"}
              </Text>

              <Ionicons
                name={isSelected ? "chevron-up" : "chevron-down"}
                size={19}
                color={theme.colors.white}
              />
            </TouchableOpacity>

            {isSelected && (
              <View style={styles.actionPanel}>
                <Text style={styles.panelTitle}>Admin actions</Text>
                <Text style={styles.fieldLabel}>Transaction status</Text>

                {TRANSACTION_OPTIONS.map((option) => {
                  const active = transactionStatus === option.value;

                  return (
                    <TouchableOpacity
                      key={option.value}
                      style={[
                        styles.actionOption,
                        active && styles.actionOptionActive,
                      ]}
                      onPress={() => setTransactionStatus(option.value)}
                    >
                      <Text
                        style={[
                          styles.actionOptionText,
                          active && styles.actionOptionTextActive,
                        ]}
                      >
                        {option.label}
                      </Text>

                      <Ionicons
                        name={active ? "radio-button-on" : "radio-button-off"}
                        size={19}
                        color={
                          active ? theme.colors.primary : theme.colors.textMuted
                        }
                      />
                    </TouchableOpacity>
                  );
                })}

                <Text style={styles.fieldLabel}>Admin resolution / notes</Text>
                <TextInput
                  style={styles.input}
                  value={resolution}
                  onChangeText={setResolution}
                  placeholder="Explain your investigation or decision..."
                  placeholderTextColor={theme.colors.disabled}
                  multiline
                  maxLength={2000}
                  textAlignVertical="top"
                />

                <Text style={styles.characterCount}>
                  {resolution.length}/2000
                </Text>

                <TouchableOpacity
                  style={[styles.reviewingButton, saving && styles.disabled]}
                  disabled={saving}
                  onPress={() => updateReport(item.id, "reviewing")}
                >
                  <Ionicons
                    name="search-outline"
                    size={18}
                    color={theme.colors.white}
                  />
                  <Text style={styles.buttonText}>Mark as Reviewing</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.resolveButton, saving && styles.disabled]}
                  disabled={saving}
                  onPress={() => updateReport(item.id, "resolved")}
                >
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={18}
                    color={theme.colors.white}
                  />
                  <Text style={styles.buttonText}>Resolve Report</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.rejectButton, saving && styles.disabled]}
                  disabled={saving}
                  onPress={() => updateReport(item.id, "rejected")}
                >
                  <Ionicons
                    name="close-circle-outline"
                    size={18}
                    color={theme.colors.white}
                  />
                  <Text style={styles.buttonText}>Reject Report</Text>
                </TouchableOpacity>

                {saving && (
                  <ActivityIndicator
                    color={theme.colors.primary}
                    style={styles.saving}
                  />
                )}
              </View>
            )}
          </>
        )}
      </View>
    );
  };

  const handleModerateListing = async (
    listingId: string,
    action: "hide" | "restore",
  ) => {
    try {
      setSavingListingId(listingId);

      const newStatus = await moderateListing(listingId, action);

      setListingStatuses((current) => ({
        ...current,
        [listingId]: newStatus,
      }));

      Alert.alert(
        "Success",
        action === "hide"
          ? "Listing has been hidden from buyers."
          : `Listing restored with status: ${newStatus}.`,
      );
    } catch (error) {
      console.error("Moderate listing error:", error);

      const message =
        typeof error === "object" && error !== null && "message" in error
          ? String(error.message)
          : String(error);

      Alert.alert("Unable to moderate listing", message);
    } finally {
      setSavingListingId(null);
    }
  };

  const renderUserReport = ({ item }: { item: AdminUserReport }) => {
    const statusColor =
      item.status === "open"
        ? "#A15C00"
        : item.status === "reviewed"
          ? theme.colors.success
          : theme.colors.danger;

    const isSelected = selectedUserReport === item.id;
    const listingStatus = item.listing_id
      ? listingStatuses[item.listing_id]
      : undefined;
    const listing = item.listing_id
      ? listingDetails[item.listing_id]
      : undefined;
    const isSavingListing = savingListingId === item.listing_id;

    return (
      <View style={styles.reportCard}>
        <View style={styles.reportTop}>
          <View style={styles.categoryIcon}>
            <Ionicons
              name="person-outline"
              size={20}
              color={theme.colors.primary}
            />
          </View>

          <View style={styles.reportHeading}>
            <Text style={styles.category}>{item.reason.toUpperCase()}</Text>
            <Text style={styles.reportDate}>
              {new Date(item.created_at).toLocaleDateString()}
            </Text>
          </View>

          <View style={styles.statusBadge}>
            <Text style={[styles.statusText, { color: statusColor }]}>
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>

        {item.listing_id && (
          <View style={styles.productInfo}>
            {listing?.thumbnail_images?.[0] || listing?.images?.[0] ? (
              <Image
                source={{
                  uri:
                    listing.thumbnail_images?.[0] || listing.images?.[0] || "",
                }}
                style={styles.productImage}
                contentFit="cover"
                cachePolicy="memory-disk"
                recyclingKey={
                  listing.thumbnail_images?.[0] || listing.images?.[0] || ""
                }
                allowDownscaling
              />
            ) : (
              <View style={styles.productImagePlaceholder}>
                <Ionicons
                  name="image-outline"
                  size={28}
                  color={theme.colors.textMuted}
                />
              </View>
            )}

            <View style={styles.productInfoText}>
              <Text style={styles.productLabel}>REPORTED PRODUCT</Text>
              <Text style={styles.productTitle}>
                {listing?.title ?? "Loading product details..."}
              </Text>
              <Text style={styles.reportDate}>
                Seller ID: {listing?.seller_id ?? "Loading..."}
              </Text>
            </View>
          </View>
        )}

        <Text style={styles.detailsHeading}>Report details</Text>
        <Text style={styles.details}>
          {item.details || "No additional details provided."}
        </Text>

        <Text style={styles.reportDate}>
          Reported user ID: {item.reported_user_id}
        </Text>

        {item.listing_id && (
          <>
            <Text style={styles.reportDate}>Listing ID: {item.listing_id}</Text>

            <Text style={styles.reportDate}>
              Listing status: {(listingStatus ?? "Loading...").toUpperCase()}
            </Text>

            {listingStatus && (
              <TouchableOpacity
                style={[
                  styles.manageButton,
                  isSavingListing && styles.disabled,
                ]}
                disabled={isSavingListing}
                onPress={() =>
                  handleModerateListing(
                    item.listing_id!,
                    listingStatus === "hidden" ? "restore" : "hide",
                  )
                }
              >
                {isSavingListing ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.manageButtonText}>
                    {listingStatus === "hidden"
                      ? "Restore Listing"
                      : "Hide Listing"}
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </>
        )}

        {item.admin_note && (
          <Text style={styles.details}>Admin note: {item.admin_note}</Text>
        )}

        {item.status === "open" && (
          <>
            <TouchableOpacity
              style={[
                styles.manageButton,
                isSelected && styles.manageButtonActive,
              ]}
              onPress={() => {
                setSelectedUserReport(isSelected ? null : item.id);
                setUserAdminNote("");
              }}
            >
              <Text style={styles.manageButtonText}>
                {isSelected ? "Cancel" : "Manage Report"}
              </Text>
            </TouchableOpacity>

            {isSelected && (
              <View style={styles.actionPanel}>
                <Text style={styles.panelTitle}>Admin Action</Text>

                <TextInput
                  style={styles.input}
                  placeholder="Add admin note (optional)"
                  placeholderTextColor={theme.colors.textMuted}
                  value={userAdminNote}
                  onChangeText={setUserAdminNote}
                  multiline
                  maxLength={1000}
                />

                <TouchableOpacity
                  style={[
                    styles.reviewingButton,
                    savingUserReport && styles.disabled,
                  ]}
                  disabled={savingUserReport}
                  onPress={() => handleUserReportUpdate(item.id, "reviewed")}
                >
                  {savingUserReport ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.buttonText}>Mark as Reviewed</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.rejectButton,
                    savingUserReport && styles.disabled,
                  ]}
                  disabled={savingUserReport}
                  onPress={() => handleUserReportUpdate(item.id, "dismissed")}
                >
                  <Text style={styles.buttonText}>Dismiss Report</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList<TransactionReport | AdminUserReport>
        data={activeTab === "transactions" ? filteredReports : userReports}
        renderItem={({ item }) =>
          "transaction_id" in item
            ? renderReport({ item })
            : renderUserReport({ item })
        }
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        ListHeaderComponent={
          <View>
            {/* Top navigation */}
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => router.back()}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="arrow-back"
                  size={19}
                  color={theme.colors.text}
                />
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
              <Text style={styles.pageTitle}>Reports</Text>
              <Text style={styles.pageSubtitle}>
                Review and manage reports submitted by the UniHub community.
              </Text>
            </View>

            {/* Admin shortcuts */}
            <View style={styles.shortcutRow}>
              <TouchableOpacity
                style={styles.shortcutCard}
                onPress={() => router.push("/admin/account-moderation")}
                activeOpacity={0.75}
              >
                <View style={styles.shortcutIcon}>
                  <Ionicons
                    name="people-outline"
                    size={20}
                    color={theme.colors.primary}
                  />
                </View>
                <View style={styles.shortcutTextContainer}>
                  <Text style={styles.shortcutTitle}>Accounts</Text>
                  <Text style={styles.shortcutSubtitle}>Manage users</Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={theme.colors.textMuted}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.shortcutCard}
                onPress={() => router.push("/admin/seller-badges")}
                activeOpacity={0.75}
              >
                <View style={styles.shortcutIcon}>
                  <Ionicons
                    name="ribbon-outline"
                    size={20}
                    color={theme.colors.primary}
                  />
                </View>
                <View style={styles.shortcutTextContainer}>
                  <Text style={styles.shortcutTitle}>Seller badges</Text>
                  <Text style={styles.shortcutSubtitle}>Manage badges</Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={theme.colors.textMuted}
                />
              </TouchableOpacity>
            </View>

            {/* Main tabs */}
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[
                  styles.mainTab,
                  activeTab === "transactions" && styles.mainTabActive,
                ]}
                onPress={() => setActiveTab("transactions")}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="receipt-outline"
                  size={17}
                  color={
                    activeTab === "transactions"
                      ? theme.colors.primary
                      : theme.colors.textMuted
                  }
                />
                <Text
                  style={[
                    styles.mainTabText,
                    activeTab === "transactions" && styles.mainTabTextActive,
                  ]}
                >
                  Transactions
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.mainTab,
                  activeTab === "users" && styles.mainTabActive,
                ]}
                onPress={() => setActiveTab("users")}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="people-outline"
                  size={17}
                  color={
                    activeTab === "users"
                      ? theme.colors.primary
                      : theme.colors.textMuted
                  }
                />
                <Text
                  style={[
                    styles.mainTabText,
                    activeTab === "users" && styles.mainTabTextActive,
                  ]}
                >
                  Users & Listings
                </Text>
              </TouchableOpacity>
            </View>

            {/* Transaction overview */}
            {activeTab === "transactions" && (
              <>
                <View style={styles.sectionHeading}>
                  <View>
                    <Text style={styles.sectionTitle}>Overview</Text>
                    <Text style={styles.sectionSubtitle}>
                      Transaction report summary
                    </Text>
                  </View>

                  <View style={styles.totalBadge}>
                    <Text style={styles.totalBadgeText}>
                      {reports.length} total
                    </Text>
                  </View>
                </View>

                <View style={styles.statsGrid}>
                  <View style={styles.statCard}>
                    <View style={styles.statCardTop}>
                      <View
                        style={[
                          styles.statIcon,
                          { backgroundColor: "#FFF3D6" },
                        ]}
                      >
                        <Ionicons
                          name="alert-circle-outline"
                          size={19}
                          color="#A15C00"
                        />
                      </View>
                      <Text style={styles.statLabel}>Open</Text>
                    </View>
                    <Text style={styles.statNumber}>{openCount}</Text>
                  </View>

                  <View style={styles.statCard}>
                    <View style={styles.statCardTop}>
                      <View
                        style={[
                          styles.statIcon,
                          { backgroundColor: theme.colors.primarySoft },
                        ]}
                      >
                        <Ionicons
                          name="search-outline"
                          size={19}
                          color={theme.colors.primary}
                        />
                      </View>
                      <Text style={styles.statLabel}>Reviewing</Text>
                    </View>
                    <Text style={styles.statNumber}>{reviewingCount}</Text>
                  </View>

                  <View style={styles.statCard}>
                    <View style={styles.statCardTop}>
                      <View
                        style={[
                          styles.statIcon,
                          { backgroundColor: theme.colors.successSoft },
                        ]}
                      >
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={19}
                          color={theme.colors.success}
                        />
                      </View>
                      <Text style={styles.statLabel}>Resolved</Text>
                    </View>
                    <Text style={styles.statNumber}>{resolvedCount}</Text>
                  </View>

                  <View style={styles.statCard}>
                    <View style={styles.statCardTop}>
                      <View
                        style={[
                          styles.statIcon,
                          { backgroundColor: theme.colors.dangerSoft },
                        ]}
                      >
                        <Ionicons
                          name="close-circle-outline"
                          size={19}
                          color={theme.colors.danger}
                        />
                      </View>
                      <Text style={styles.statLabel}>Rejected</Text>
                    </View>
                    <Text style={styles.statNumber}>{rejectedCount}</Text>
                  </View>
                </View>

                <View style={styles.sectionHeading}>
                  <View>
                    <Text style={styles.sectionTitle}>Recent reports</Text>
                    <Text style={styles.sectionSubtitle}>
                      Filter reports by their current status.
                    </Text>
                  </View>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filters}
                >
                  {FILTERS.map((item) => {
                    const active = filter === item;

                    return (
                      <TouchableOpacity
                        key={item}
                        style={[
                          styles.filterButton,
                          active && styles.filterActive,
                        ]}
                        onPress={() => setFilter(item)}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.filterText,
                            active && styles.filterTextActive,
                          ]}
                        >
                          {item === "all"
                            ? "All reports"
                            : STATUS_CONFIG[item].label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            )}

            {activeTab === "users" && (
              <View style={styles.userSectionHeading}>
                <View>
                  <Text style={styles.sectionTitle}>
                    User & listing reports
                  </Text>
                  <Text style={styles.sectionSubtitle}>
                    Review reported users and their listings.
                  </Text>
                </View>
                <View style={styles.totalBadge}>
                  <Text style={styles.totalBadgeText}>
                    {userReports.length} total
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.reportListHeading}>
              <Text style={styles.reportListLabel}>
                {activeTab === "transactions"
                  ? "REPORT LIST"
                  : "USER REPORT LIST"}
              </Text>
              <Ionicons
                name="refresh-outline"
                size={16}
                color={theme.colors.textMuted}
              />
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.emptyState}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <Text style={styles.emptyText}>Loading reports...</Text>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="file-tray-outline"
                  size={30}
                  color={theme.colors.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>No reports found</Text>
              <Text style={styles.emptyText}>
                {activeTab === "transactions"
                  ? "There are no transaction reports matching this filter."
                  : "There are no user or listing reports yet."}
              </Text>
            </View>
          )
        }
      />

      {loading && (reports.length > 0 || userReports.length > 0) && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: theme.colors.background,
  },
  list: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
    flexGrow: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
  },
  eyebrow: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
    letterSpacing: 1,
    color: theme.colors.textMuted,
    marginBottom: 2,
  },
  title: {
    fontSize: theme.font.xl,
    fontFamily: theme.fonts.heading,
    color: theme.colors.text,
  },
  subtitle: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    fontSize: theme.font.lg,
    fontFamily: theme.fonts.heading,
    color: theme.colors.text,
  },
  totalText: {
    color: theme.colors.textMuted,
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.body,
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
  shortcutRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
  },
  shortcutCard: {
    flex: 1,
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: theme.spacing.sm,
    ...theme.shadow.card,
  },
  shortcutIcon: {
    width: 34,
    height: 34,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  shortcutTextContainer: {
    flex: 1,
    gap: 3,
  },
  shortcutTitle: {
    fontSize: 12,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
  },
  shortcutSubtitle: {
    fontSize: 10,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
  },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#EDEFF3",
    borderRadius: theme.radius.md,
    padding: 4,
    marginBottom: theme.spacing.xl,
  },
  mainTab: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 5,
    borderRadius: theme.radius.sm,
  },
  mainTabActive: {
    backgroundColor: theme.colors.surface,
    ...theme.shadow.card,
  },
  mainTabText: {
    fontSize: 11,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.textMuted,
  },
  mainTabTextActive: {
    color: theme.colors.primary,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing.md,
  },
  sectionSubtitle: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    marginTop: 3,
  },
  totalBadge: {
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
  },
  totalBadgeText: {
    color: theme.colors.primaryDark,
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
  },
  statCard: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    ...theme.shadow.card,
  },
  statCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  statLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
  },
  statNumber: {
    fontSize: 27,
    fontFamily: theme.fonts.display,
    color: theme.colors.text,
    marginTop: theme.spacing.sm,
  },
  filters: {
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.md,
  },
  filterButton: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  filterActive: {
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
  userSectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing.lg,
  },
  reportListHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing.md,
    paddingTop: theme.spacing.xs,
  },
  reportListLabel: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
    letterSpacing: 1,
    color: theme.colors.textMuted,
  },
  reportCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    ...theme.shadow.card,
  },
  reportTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  reportHeading: {
    flex: 1,
  },
  category: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
  },
  reportDate: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    marginTop: 3,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.full,
  },
  statusText: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
  },
  detailsHeading: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.textMuted,
    marginBottom: theme.spacing.xs,
  },
  details: {
    fontSize: theme.font.sm,
    lineHeight: 21,
    fontFamily: theme.fonts.body,
    color: theme.colors.text,
  },
  metadata: {
    borderTopWidth: theme.border.width,
    borderTopColor: theme.colors.border,
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  metadataRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  metadataText: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
  },
  previousResolution: {
    backgroundColor: theme.colors.primarySoft,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  resolutionTitle: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.primaryDark,
    marginBottom: theme.spacing.xs,
  },
  resolutionText: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.body,
    color: theme.colors.text,
    lineHeight: 20,
  },
  manageButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.md,
  },
  manageButtonActive: {
    backgroundColor: theme.colors.primaryDark,
  },
  manageButtonText: {
    color: theme.colors.white,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
  },
  actionPanel: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    marginTop: theme.spacing.md,
    padding: theme.spacing.md,
  },
  panelTitle: {
    fontSize: theme.font.md,
    fontFamily: theme.fonts.heading,
    color: theme.colors.text,
    marginBottom: theme.spacing.xs,
  },
  fieldLabel: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  actionOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    marginBottom: theme.spacing.sm,
  },
  actionOptionActive: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.primary,
  },
  actionOptionText: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.body,
    color: theme.colors.text,
  },
  actionOptionTextActive: {
    color: theme.colors.primaryDark,
    fontFamily: theme.fonts.bodyBold,
  },
  input: {
    minHeight: 100,
    backgroundColor: theme.colors.background,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.body,
    color: theme.colors.text,
  },
  characterCount: {
    textAlign: "right",
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
  },
  reviewingButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.md,
  },
  resolveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.success,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.sm,
  },
  rejectButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.danger,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.sm,
  },
  buttonText: {
    color: theme.colors.white,
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.bodyBold,
  },
  disabled: {
    opacity: 0.5,
  },
  saving: {
    marginTop: theme.spacing.md,
  },
  loader: {
    marginTop: theme.spacing.xl,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: theme.spacing.xxl,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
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
  loadingOverlay: {
    position: "absolute",
    top: theme.spacing.sm,
    right: theme.spacing.lg,
  },
  productInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
  },
  productImage: {
    width: 84,
    height: 84,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.border,
  },
  productImagePlaceholder: {
    width: 84,
    height: 84,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  productInfoText: {
    flex: 1,
    gap: 4,
  },
  productLabel: {
    fontSize: theme.font.xs,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.primary,
  },
  productTitle: {
    fontSize: theme.font.md,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.text,
  },

  backButtonText: {
    fontSize: theme.font.sm,
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.primary,
  },
  manageAccountRow: {
    width: "100%",
    alignItems: "flex-end",
  },
});
