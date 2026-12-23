import { PriceDisplay } from "@/components/PriceDisplay";
import { Skeleton } from "@/components/Skeleton";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { Listing } from "@/types/listing";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { FavoriteButton } from "./FavoriteButton";

const CONDITION = {
  new: "New",
  like_new: "Like new",
  used: "Used",
} as const;

export function ListingCard({
  item,
  onPress,
}: {
  item: Listing;
  onPress?: () => void;
}) {
  const cover = item.images?.[0];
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
      {cover ? (
        <Image
          source={{ uri: cover }}
          style={styles.image}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <View>
          {cover ? (
            <Image
              source={{ uri: cover }}
              style={styles.image}
              contentFit="cover"
              transition={150}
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
      )}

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
});
