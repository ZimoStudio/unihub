import { PriceDisplay } from "@/components/PriceDisplay";
import { Skeleton } from "@/components/Skeleton";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { Listing } from "@/types/listing";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { FavoriteButton } from "./FavoriteButton";

const CONDITION = {
  new: "New",
  like_new: "Like new",
  used: "Used",
} as const;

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
        border: theme.colors.accent,
        text: theme.colors.text,
      };
  }
}

function ListingCardComponent({
  item,
  sellerBadges = [],
  onPress,
}: {
  item: Listing;
  sellerBadges?: {
    id: string;
    name: string;
    description: string | null;
  }[];
  onPress?: () => void;
}) {
  const cover = item.thumbnail_images?.[0] || item.images?.[0];
  const availableStock = Math.max(
    0,
    item.stock_quantity - item.reserved_quantity,
  );

  const listingLabel =
    item.listing_type === "stock"
      ? `Stock · ${availableStock} available`
      : "Used · One-off";
  const meta = [CONDITION[item.condition], item.location]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, RM ${Number(item.price).toFixed(0)}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View>
        {cover ? (
          <Image
            source={{ uri: cover }}
            style={styles.image}
            contentFit="cover"
            transition={100}
            cachePolicy="memory-disk"
            recyclingKey={cover}
            allowDownscaling
          />
        ) : (
          <View style={[styles.image, styles.noImage]}>
            <Ionicons
              name="image-outline"
              size={28}
              color={theme.colors.disabled}
            />
          </View>
        )}

        <View style={styles.heart}>
          <FavoriteButton
            listingId={item.id}
            sellerId={item.seller_id}
            size={34}
          />
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <PriceDisplay value={item.price} />
        <View style={styles.productRating}>
          <Ionicons name="star" size={13} color="#F5A623" />

          <Text style={styles.productRatingText}>
            {item.product_review_count
              ? `${Number(item.product_rating_average).toFixed(1)} (${item.product_review_count})`
              : "No reviews"}
          </Text>
        </View>
        <Text style={styles.listingType}>{listingLabel}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {meta}
        </Text>
        <View style={styles.sellerRow}>
          <Text style={styles.seller} numberOfLines={1}>
            {item.seller?.full_name ?? "User"}
          </Text>
          {item.seller?.is_student_verified && <StudentBadge />}
        </View>

        {sellerBadges.length > 0 && (
          <View style={styles.sellerBadges}>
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
                  <Ionicons name="ribbon" size={12} color={colors.text} />
                  <Text
                    style={[styles.sellerBadgeText, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {badge.name}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </Pressable>
  );
}

export function ListingCardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.image}>
        <Skeleton width="100%" height="100%" radius={theme.radius.md} />
      </View>
      <View style={styles.body}>
        <Skeleton height={14} />
        <Skeleton height={14} width="60%" />
        <Skeleton height={18} width="40%" />
        <Skeleton height={12} width="75%" />
      </View>
    </View>
  );
}

export const ListingCard = memo(ListingCardComponent);

const styles = StyleSheet.create({
  card: { flex: 1 },
  image: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.placeholder,
    overflow: "hidden",
  },
  noImage: { alignItems: "center", justifyContent: "center" },
  body: { paddingTop: theme.spacing.sm, gap: theme.spacing.xs },
  title: {
    minHeight: 36,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    lineHeight: 18,
    color: theme.colors.text,
  },
  meta: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  sellerRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  seller: {
    flexShrink: 1,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  heart: {
    position: "absolute",
    top: theme.spacing.sm,
    right: theme.spacing.sm,
  },
  listingType: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.primary,
  },
  productRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  productRatingText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  sellerBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginTop: 2,
  },
  sellerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.background,
    maxWidth: "100%",
  },
  sellerBadgeText: {
    flexShrink: 1,
    fontFamily: theme.fonts.bodyBold,
    fontSize: 9,
    color: theme.colors.text,
  },
});
