import { Avatar } from "@/components/Avatar";
import { IconButton } from "@/components/IconButton";
import { ListingCard } from "@/components/ListingCard";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { fetchSellerReviews, type SellerReview } from "@/lib/reviews";
import { supabase } from "@/lib/supabase";
import { Listing } from "@/types/listing";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type SellerProfile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  is_student_verified: boolean;
  university: string | null;
  created_at: string;
};

type SellerListing = Listing & {
  status: "active" | "sold" | "hidden";
};

type SellerBadge = {
  id: string;
  name: string;
  description: string | null;
};

function getSellerBadgeColors(name: string) {
  switch (name) {
    case "Trusted Seller":
      return {
        background: "#F8E8DC",
        border: "#B87333",
        text: "#8C4B24",
        icon: "#8C4B24",
      };

    case "Top Seller":
      return {
        background: "#E9EDF2",
        border: "#8A929D",
        text: "#56616F",
        icon: "#56616F",
      };

    case "Elite Seller":
      return {
        background: "#FFF2CC",
        border: "#C18A16",
        text: "#805B08",
        icon: "#805B08",
      };

    default:
      return {
        background: theme.colors.background,
        border: theme.colors.border,
        text: theme.colors.text,
        icon: theme.colors.accent,
      };
  }
}

export default function SellerProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [reviews, setReviews] = useState<SellerReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [listings, setListings] = useState<SellerListing[]>([]);
  const [sellerBadges, setSellerBadges] = useState<SellerBadge[]>([]);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!id) {
        setError(true);
        setLoading(false);
        return;
      }

      try {
        const [profileResult, reviewResult, listingResult, badgeResult] =
          await Promise.all([
            supabase
              .from("profiles")
              .select(
                "id, full_name, avatar_url, is_student_verified, university, created_at",
              )
              .eq("id", id)
              .single(),

            fetchSellerReviews(id),

            supabase
              .from("listings")
              .select(
                "id, title, price, images, condition, location, created_at, seller_id, listing_type, stock_quantity, reserved_quantity, status, seller:profiles!listings_seller_id_fkey(full_name, avatar_url, is_student_verified, university)",
              )
              .eq("seller_id", id)
              .is("deleted_at", null)
              .in("status", ["active", "sold"])
              .order("created_at", { ascending: false }),

            supabase
              .from("seller_badge_applications")
              .select(
                `
              badge_id,
              badge:seller_badges (
                id,
                name,
                description
              )
            `,
              )
              .eq("seller_id", id)
              .eq("status", "approved"),
          ]);

        if (profileResult.error) throw profileResult.error;
        if (listingResult.error) throw listingResult.error;
        if (badgeResult.error) throw badgeResult.error;

        if (active) {
          setProfile(profileResult.data as SellerProfile);
          setReviews(reviewResult);
          setListings((listingResult.data ?? []) as unknown as SellerListing[]);

          const badges = (badgeResult.data ?? [])
            .map((item: any) => {
              const badge = Array.isArray(item.badge)
                ? item.badge[0]
                : item.badge;

              return badge ?? null;
            })
            .filter(
              (badge: SellerBadge | null): badge is SellerBadge => !!badge,
            );

          setSellerBadges(badges);
        }
      } catch (e) {
        console.error("Failed to load seller profile:", e);
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [id]);

  const averageRating =
    reviews.length > 0
      ? reviews.reduce((total, review) => total + review.rating, 0) /
        reviews.length
      : 0;

  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-MY", {
        month: "long",
        year: "numeric",
      })
    : null;

  const availableListings = listings.filter((item) => {
    if (item.status !== "active") return false;

    if (item.listing_type === "stock") {
      return item.stock_quantity - item.reserved_quantity > 0;
    }

    return true;
  });

  const soldListings = listings.filter((item) => {
    if (item.status === "sold") return true;

    return (
      item.listing_type === "stock" &&
      item.stock_quantity - item.reserved_quantity <= 0
    );
  });

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <IconButton
            icon="arrow-back"
            label="Go back"
            onPress={() => router.back()}
          />
          <Text style={styles.headerTitle}>Seller Profile</Text>
        </View>

        <View style={styles.loading}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !profile) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <IconButton
            icon="arrow-back"
            label="Go back"
            onPress={() => router.back()}
          />
          <Text style={styles.headerTitle}>Seller Profile</Text>
        </View>

        <View style={styles.empty}>
          <Ionicons
            name="person-outline"
            size={42}
            color={theme.colors.disabled}
          />
          <Text style={styles.emptyTitle}>Profile unavailable</Text>
          <Text style={styles.muted}>
            This seller profile could not be loaded.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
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
          <Text style={styles.headerTitle}>Seller Profile</Text>
        </View>

        {/* Seller information */}
        <View style={styles.profileCard}>
          <Avatar uri={profile.avatar_url} name={profile.full_name} size={88} />

          <Text style={styles.name}>{profile.full_name ?? "User"}</Text>

          {profile.is_student_verified ? (
            <View style={styles.studentRow}>
              <StudentBadge />
              {!!profile.university && (
                <Text style={styles.muted}>{profile.university}</Text>
              )}
            </View>
          ) : (
            <Text style={styles.muted}>Not verified as student</Text>
          )}

          {!!memberSince && (
            <Text style={styles.muted}>Member since {memberSince}</Text>
          )}

          {/* Approved seller badges */}
          {sellerBadges.length > 0 && (
            <View style={styles.sellerBadgesSection}>
              <Text style={styles.sellerBadgesTitle}>Seller Achievements</Text>

              <View style={styles.sellerBadgesList}>
                {sellerBadges.map((badge) => {
                  const colors = getSellerBadgeColors(badge.name);

                  return (
                    <View
                      key={badge.id}
                      style={[
                        styles.sellerBadge,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Ionicons name="ribbon" size={16} color={colors.icon} />
                      <Text
                        style={[styles.sellerBadgeText, { color: colors.text }]}
                      >
                        {badge.name}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </View>

        {/* Rating summary */}
        <View style={styles.ratingCard}>
          <Text style={styles.sectionTitle}>Seller Rating</Text>

          <View style={styles.ratingSummary}>
            <Text style={styles.average}>
              {reviews.length > 0 ? averageRating.toFixed(1) : "—"}
            </Text>

            <View style={styles.ratingDetails}>
              <View style={styles.stars}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Ionicons
                    key={star}
                    name={
                      star <= Math.round(averageRating)
                        ? "star"
                        : "star-outline"
                    }
                    size={20}
                    color={theme.colors.accent}
                  />
                ))}
              </View>

              <Text style={styles.muted}>
                {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
              </Text>
            </View>
          </View>
        </View>

        {/* Available listings */}
        <View style={styles.productsSection}>
          <Text style={styles.sectionTitle}>
            Available Items ({availableListings.length})
          </Text>

          {availableListings.length === 0 ? (
            <Text style={styles.muted}>No available items.</Text>
          ) : (
            <View style={styles.productsGrid}>
              {availableListings.map((item) => (
                <View key={item.id} style={styles.productCell}>
                  <ListingCard
                    item={item}
                    onPress={() =>
                      router.push({
                        pathname: "/listing/[id]",
                        params: { id: item.id },
                      })
                    }
                  />
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Sold listings */}
        <View style={styles.productsSection}>
          <Text style={styles.sectionTitle}>
            Sold / Out of Stock ({soldListings.length})
          </Text>

          {soldListings.length === 0 ? (
            <Text style={styles.muted}>No sold items yet.</Text>
          ) : (
            <View style={styles.productsGrid}>
              {soldListings.map((item) => (
                <View key={item.id} style={styles.productCell}>
                  <View style={styles.soldProduct}>
                    <ListingCard
                      item={item}
                      onPress={() =>
                        router.push({
                          pathname: "/listing/[id]",
                          params: { id: item.id },
                        })
                      }
                    />

                    <View style={styles.soldBadge}>
                      <Text style={styles.soldBadgeText}>
                        {item.listing_type === "used" ? "SOLD" : "OUT OF STOCK"}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Reviews list */}
        <View style={styles.reviewsSection}>
          <Text style={styles.sectionTitle}>Buyer Reviews</Text>

          {reviews.length === 0 ? (
            <View style={styles.emptyReviews}>
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={36}
                color={theme.colors.disabled}
              />
              <Text style={styles.emptyTitle}>No reviews yet</Text>
              <Text style={styles.muted}>
                This seller has not received any reviews.
              </Text>
            </View>
          ) : (
            reviews.map((review) => (
              <View key={review.id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <Avatar
                    uri={review.buyer?.avatar_url}
                    name={review.buyer?.full_name}
                    size={42}
                  />

                  <View style={styles.buyerInfo}>
                    <Text style={styles.buyerName}>
                      {review.buyer?.full_name ?? "Buyer"}
                    </Text>

                    <View style={styles.reviewStars}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Ionicons
                          key={star}
                          name={star <= review.rating ? "star" : "star-outline"}
                          size={14}
                          color={theme.colors.accent}
                        />
                      ))}
                    </View>
                  </View>

                  <Text style={styles.reviewDate}>
                    {new Date(review.created_at).toLocaleDateString("en-MY", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </Text>
                </View>

                <View style={styles.reviewProduct}>
                  {review.listing_image ? (
                    <Image
                      source={{ uri: review.listing_image }}
                      style={styles.reviewProductImage}
                    />
                  ) : (
                    <View style={styles.reviewProductPlaceholder}>
                      <Ionicons
                        name="image-outline"
                        size={20}
                        color={theme.colors.disabled}
                      />
                    </View>
                  )}

                  <View style={styles.reviewProductInfo}>
                    <Text style={styles.reviewProductLabel}>
                      Product purchased
                    </Text>
                    <Text style={styles.reviewProductName} numberOfLines={2}>
                      {review.listing_title ?? "Product"}
                    </Text>
                  </View>
                </View>

                {!!review.comment && (
                  <Text style={styles.comment}>{review.comment}</Text>
                )}
              </View>
            ))
          )}
        </View>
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
    gap: theme.spacing.md,
  },
  headerTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.xl,
    color: theme.colors.text,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  profileCard: {
    alignItems: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.xl,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
  },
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
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
    textAlign: "center",
  },
  sellerBadgesSection: {
    width: "100%",
    alignItems: "center",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  sellerBadgesTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  sellerBadgesList: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: theme.spacing.sm,
  },
  sellerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: 999,
    borderWidth: 1,
  },
  sellerBadgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.text,
  },
  ratingCard: {
    padding: theme.spacing.lg,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
    gap: theme.spacing.md,
  },
  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  ratingSummary: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.lg,
  },
  average: {
    fontFamily: theme.fonts.display,
    fontSize: 42,
    color: theme.colors.text,
  },
  ratingDetails: {
    gap: theme.spacing.xs,
  },
  stars: {
    flexDirection: "row",
    gap: 3,
  },
  reviewsSection: {
    gap: theme.spacing.md,
  },
  reviewCard: {
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    gap: theme.spacing.md,
  },
  reviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  buyerInfo: {
    flex: 1,
    gap: 4,
  },
  buyerName: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  reviewStars: {
    flexDirection: "row",
    gap: 2,
  },
  reviewDate: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  comment: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    lineHeight: 22,
    color: theme.colors.text,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.xl,
  },
  emptyReviews: {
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
  productsSection: {
    gap: theme.spacing.md,
  },
  productsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -theme.spacing.sm,
  },
  productCell: {
    width: "50%",
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: theme.spacing.lg,
  },
  soldProduct: {
    position: "relative",
  },
  soldBadge: {
    position: "absolute",
    top: theme.spacing.sm,
    left: theme.spacing.sm,
    backgroundColor: theme.colors.danger,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  soldBadgeText: {
    color: "#FFFFFF",
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
  },
  reviewProduct: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.sm,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.background,
  },
  reviewProductImage: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surface,
  },
  reviewProductPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewProductInfo: {
    flex: 1,
    gap: 4,
  },
  reviewProductLabel: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  reviewProductName: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
});
