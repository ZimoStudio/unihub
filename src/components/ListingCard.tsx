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
    item.listing_type === "stock" ? `${availableStock} available` : "One-off";

  const condition = CONDITION[item.condition];

  const location = item.location;

  const hasSellerBadge = sellerBadges.length > 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, RM ${Number(item.price).toFixed(2)}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {/* Product image */}
      <View style={styles.imageWrap}>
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
            size={32}
          />
        </View>

        {/* Seller badge: icon only */}
        {hasSellerBadge && (
          <View style={styles.badgePin}>
            <Ionicons name="ribbon" size={13} color="#805B08" />
          </View>
        )}
      </View>

      {/* Product information */}
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>

        <View style={styles.priceRow}>
          <PriceDisplay value={item.price} decimals={2} />
        </View>

        <View style={styles.ratingRow}>
          <Ionicons name="star" size={11} color="#F5A623" />
          <Text style={styles.ratingText}>
            {item.product_review_count
              ? `${Number(item.product_rating_average).toFixed(1)} (${item.product_review_count})`
              : "No reviews"}
          </Text>
        </View>

        <View style={styles.infoRow}>
          {condition && (
            <Text style={styles.condition} numberOfLines={1}>
              {condition}
            </Text>
          )}

          <View style={styles.stock}>
            <Text style={styles.stockText} numberOfLines={1}>
              {listingLabel}
            </Text>
          </View>
        </View>

        <View style={styles.bottomRow}>
          <View style={styles.locationRow}>
            <Ionicons
              name="location-outline"
              size={11}
              color={theme.colors.textMuted}
            />
            <Text style={styles.location} numberOfLines={1}>
              {location || "Location unavailable"}
            </Text>
          </View>

          {item.seller?.is_student_verified && (
            <StudentBadge variant="compact" />
          )}
        </View>
      </View>
    </Pressable>
  );
}

export function ListingCardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.imageWrap}>
        <Skeleton width="100%" height="100%" radius={0} />
      </View>

      <View style={styles.body}>
        <Skeleton height={13} />
        <Skeleton height={13} width="65%" />
        <Skeleton height={17} width="45%" />
        <Skeleton height={11} width="70%" />
      </View>
    </View>
  );
}

export const ListingCard = memo(ListingCardComponent);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#EEF0F4",
    overflow: "hidden",
  },

  pressed: {
    opacity: 0.88,
  },

  imageWrap: {
    width: "100%",
    aspectRatio: 1.08,
    backgroundColor: theme.colors.placeholder,
    overflow: "hidden",
  },

  image: {
    width: "100%",
    height: "100%",
  },

  noImage: {
    alignItems: "center",
    justifyContent: "center",
  },

  heart: {
    position: "absolute",
    top: 7,
    right: 7,
  },

  badgePin: {
    position: "absolute",
    left: 7,
    bottom: 7,
    width: 25,
    height: 25,
    borderRadius: 8,
    backgroundColor: "#FFF2CC",
    alignItems: "center",
    justifyContent: "center",
  },

  body: {
    paddingHorizontal: 9,
    paddingTop: 8,
    paddingBottom: 9,
    gap: 5,
  },

  title: {
    minHeight: 34,
    fontFamily: theme.fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.text,
  },

  priceRow: {
    minHeight: 20,
    justifyContent: "center",
  },

  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },

  ratingText: {
    fontFamily: theme.fonts.body,
    fontSize: 10,
    color: theme.colors.textMuted,
  },

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  condition: {
    fontFamily: theme.fonts.body,
    fontSize: 10,
    color: theme.colors.textMuted,
  },

  stock: {
    flexShrink: 1,
  },

  stockText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: theme.colors.primary,
  },

  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
    marginTop: 2,
  },

  locationRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },

  location: {
    flex: 1,
    fontFamily: theme.fonts.body,
    fontSize: 9,
    color: theme.colors.textMuted,
  },
});
