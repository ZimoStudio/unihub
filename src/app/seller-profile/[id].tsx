import { Avatar } from "@/components/Avatar";
import { IconButton } from "@/components/IconButton";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { fetchSellerReviews, type SellerReview } from "@/lib/reviews";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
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

export default function SellerProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [reviews, setReviews] = useState<SellerReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!id) {
        setError(true);
        setLoading(false);
        return;
      }

      try {
        const [profileResult, reviewResult] = await Promise.all([
          supabase
            .from("profiles")
            .select(
              "id, full_name, avatar_url, is_student_verified, university, created_at",
            )
            .eq("id", id)
            .single(),
          fetchSellerReviews(id),
        ]);

        if (profileResult.error) throw profileResult.error;

        if (active) {
          setProfile(profileResult.data as SellerProfile);
          setReviews(reviewResult);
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
});
