import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { DeleteListingSheet } from "@/components/DeleteListingSheet";
import { FavoriteButton } from "@/components/FavoriteButton";
import { IconButton } from "@/components/IconButton";
import { MenuRow } from "@/components/MenuRow";
import { PriceDisplay } from "@/components/PriceDisplay";
import { SafetyMenu } from "@/components/SafetyMenu";
import { Skeleton } from "@/components/Skeleton";
import { StudentBadge } from "@/components/StudentBadge";
import { TextField } from "@/components/TextField";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { useSaved } from "@/context/SavedContext";
import {
  ConversationSummary,
  fetchConversations,
  getOrCreateConversation,
  sendProductInquiryMessage,
} from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import {
  deleteListing,
  fetchListing,
  restockListing,
  setListingStatus,
} from "@/lib/listings";
import {
  fetchProductRating,
  fetchProductReviews,
  fetchSellerReviews,
  ProductReview,
} from "@/lib/reviews";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { ListingDetail } from "@/types/listing";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const CONDITION_LABEL = {
  new: "New",
  like_new: "Like new",
  used: "Used",
} as const;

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

const plural = (n: number, unit: string) =>
  `${n} ${unit}${n === 1 ? "" : "s"} ago`;

function timeAgo(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);

  if (mins < 1) return "just now";
  if (mins < 60) return plural(mins, "minute");

  const hours = Math.floor(mins / 60);
  if (hours < 24) return plural(hours, "hour");

  return plural(Math.floor(hours / 24), "day");
}

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session, isReadOnly } = useAuth();
  const { width } = useWindowDimensions();
  const { cartIds, toggleCart } = useSaved();

  const [item, setItem] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(!!id);
  const [index, setIndex] = useState(0);
  const [contacting, setContacting] = useState(false);
  const [inquiries, setInquiries] = useState<ConversationSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [restockQuantity, setRestockQuantity] = useState("1");
  const [restocking, setRestocking] = useState(false);
  const [sellerRating, setSellerRating] = useState({
    average: 0,
    count: 0,
  });
  const [sellerBadgesState, setSellerBadgesState] = useState<{
    sellerId: string;
    badges: SellerBadge[];
  } | null>(null);

  const [sellerBorderState, setSellerBorderState] = useState<{
    sellerId: string;
    uri: string | null;
  } | null>(null);

  const sellerBadges =
    sellerBadgesState?.sellerId === item?.seller_id
      ? (sellerBadgesState?.badges ?? [])
      : [];

  const sellerBorderUri =
    sellerBorderState?.sellerId === item?.seller_id
      ? (sellerBorderState?.uri ?? null)
      : null;
  const [productRating, setProductRating] = useState({
    average: 0,
    count: 0,
  });
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);

  // Ambil maklumat listing.
  useEffect(() => {
    fetchListing(id)
      .then(setItem)
      .catch((e) => {
        toast.error(getAuthErrorMessage(e));
        router.back();
      })
      .finally(() => setLoading(false));
  }, [id, router]);

  // Ambil rating seller.
  useEffect(() => {
    if (!item?.seller_id) return;

    const sellerId = item?.seller_id;

    if (typeof sellerId !== "string" || !sellerId) return;

    let active = true;

    fetchSellerReviews(item.seller_id)
      .then((reviews) => {
        if (!active) return;

        const count = reviews.length;
        const average = count
          ? reviews.reduce((total, review) => total + review.rating, 0) / count
          : 0;

        setSellerRating({ average, count });
      })
      .catch(() => {
        if (active) setSellerRating({ average: 0, count: 0 });
      });

    return () => {
      active = false;
    };
  }, [item?.seller_id]);

  // Ambil seller badges yang telah diluluskan admin.
  useEffect(() => {
    const sellerId = item?.seller_id;

    if (typeof sellerId !== "string" || sellerId.length === 0) {
      return;
    }

    const currentSellerId: string = sellerId;

    let active = true;

    async function loadSellerBadges() {
      try {
        const { data, error } = await supabase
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
          .eq("seller_id", currentSellerId)
          .eq("status", "approved");

        if (error) throw error;

        if (active) {
          const badges = (data ?? [])
            .map((application: any) => {
              const badge = Array.isArray(application.badge)
                ? application.badge[0]
                : application.badge;

              return badge ?? null;
            })
            .filter(
              (badge: SellerBadge | null): badge is SellerBadge => !!badge,
            );

          setSellerBadgesState({ sellerId: currentSellerId, badges });
        }
      } catch (error) {
        console.warn("Failed to load seller badges:", error);

        if (active) {
          setSellerBadgesState({ sellerId: currentSellerId, badges: [] });
        }
      }
    }

    void loadSellerBadges();

    return () => {
      active = false;
    };
  }, [item?.seller_id]);

  // Ambil Seller Border yang sedang digunakan oleh seller.
  useEffect(() => {
    const sellerId = item?.seller_id;

    if (typeof sellerId !== "string" || sellerId.length === 0) {
      return;
    }

    const currentSellerId: string = sellerId;

    let active = true;

    async function loadSellerBorder() {
      try {
        const { data: equippedBorder, error: equippedError } = await supabase
          .from("user_avatar_border_equipped")
          .select("border_id")
          .eq("user_id", currentSellerId)
          .eq("category", "seller")
          .maybeSingle();

        if (equippedError) throw equippedError;

        let borderUri: string | null = null;

        if (equippedBorder?.border_id) {
          const { data: border, error: borderError } = await supabase
            .from("avatar_borders")
            .select("image_url")
            .eq("id", equippedBorder.border_id)
            .maybeSingle();

          if (borderError) throw borderError;

          borderUri = border?.image_url ?? null;
        }

        if (active) {
          setSellerBorderState({ sellerId: currentSellerId, uri: borderUri });
        }
      } catch (error) {
        console.warn("Failed to load seller border:", error);

        if (active) {
          setSellerBorderState({ sellerId: currentSellerId, uri: null });
        }
      }
    }

    void loadSellerBorder();

    return () => {
      active = false;
    };
  }, [item?.seller_id]);

  // Ambil senarai mesej jika listing ini milik pengguna semasa.
  useEffect(() => {
    if (!item || session?.user.id !== item.seller_id) return;

    fetchConversations()
      .then((all) =>
        setInquiries(
          all.filter((c) =>
            c.conversation_listings?.some(
              (listing) => listing.listing_id === item.id,
            ),
          ),
        ),
      )
      .catch(() => {});
  }, [item?.id, item?.seller_id, session?.user.id]);

  const getGalleryImageUri = useCallback(
    (imageIndex: number) => {
      return (
        item?.thumbnail_images?.[imageIndex] || item?.images?.[imageIndex] || ""
      );
    },
    [item],
  );

  const prefetchGalleryImages = useCallback(
    async (currentIndex: number) => {
      if (!item) return;

      const nearbyIndexes = [currentIndex - 1, currentIndex + 1].filter(
        (i) => i >= 0 && i < item.images.length,
      );

      const urls = nearbyIndexes.map(getGalleryImageUri).filter(Boolean);

      if (urls.length > 0) {
        await Promise.all(urls.map((url) => Image.prefetch(url)));
      }
    },
    [item, getGalleryImageUri],
  );

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const nextIndex = Math.round(e.nativeEvent.contentOffset.x / width);

    setIndex(nextIndex);
    prefetchGalleryImages(nextIndex);
  };

  useEffect(() => {
    if (!item || item.images.length <= 1) return;

    void prefetchGalleryImages(0);
  }, [item, prefetchGalleryImages]);

  useEffect(() => {
    if (!id) return;

    let active = true;

    fetchProductRating(id)
      .then((result) => {
        if (active) setProductRating(result);
      })
      .catch((error) => {
        console.warn("Gagal mengambil product rating:", error);
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!id) return;

    let active = true;

    fetchProductReviews(id)
      .then((reviews) => {
        if (active) setProductReviews(reviews);
      })
      .catch((error) => {
        console.warn("Gagal mengambil product reviews:", error);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const isOwner = !!item && session?.user.id === item.seller_id;

  const onContact = async () => {
    if (isReadOnly) {
      toast.error("Your account is in read-only mode.");
      return;
    }

    if (!session || !item || contacting) return;

    setContacting(true);

    try {
      const convId = await getOrCreateConversation(item.id);

      await sendProductInquiryMessage(convId, item.id);

      router.push({
        pathname: "/chat/[id]",
        params: { id: convId },
      });
    } catch (error) {
      console.error("CONTACT SELLER ERROR:", error);
      toast.error(getAuthErrorMessage(error));
    } finally {
      setContacting(false);
    }
  };

  const toggleSold = async () => {
    if (isReadOnly) {
      toast.error("Your account is in read-only mode.");
      return;
    }
    if (!item || busy) return;

    const next = item.status === "sold" ? "active" : "sold";

    if (
      next === "active" &&
      item.listing_type === "stock" &&
      item.stock_quantity <= 0
    ) {
      toast.error("Cannot reactivate: stock quantity is zero");
      return;
    }
    setBusy(true);

    try {
      await setListingStatus(item.id, next);
      setItem({ ...item, status: next });
      toast.success(next === "sold" ? "Marked as sold" : "Listing reactivated");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const handleRestock = async () => {
    if (isReadOnly) {
      toast.error("Your account is in read-only mode.");
      return;
    }
    if (!item || restocking) return;

    const quantity = Number(restockQuantity);

    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 999999) {
      toast.error("Enter a valid quantity (1–999999)");
      return;
    }

    setRestocking(true);

    try {
      await restockListing(item.id, quantity);

      const updated = await fetchListing(item.id);
      setItem(updated);
      setRestockQuantity("1");

      toast.success(`${quantity} units added to stock`);
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setRestocking(false);
    }
  };

  const performDelete = async () => {
    if (isReadOnly) {
      toast.error("Your account is in read-only mode.");
      return;
    }
    if (!item || !isOwner) return;

    try {
      await deleteListing(item.id);
      setDeleteOpen(false);
      toast.success("Listing deleted");
      router.replace("/seller");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  if (loading || !item) {
    return (
      <View style={styles.root}>
        <Skeleton width="100%" height={width} radius={0} />

        <View style={[styles.section, { gap: theme.spacing.md }]}>
          <Skeleton height={28} width="35%" />
          <Skeleton height={20} />
          <Skeleton height={20} width="70%" />
        </View>

        <SafeAreaView
          edges={["top"]}
          style={styles.topBar}
          pointerEvents="box-none"
        >
          <IconButton
            icon="arrow-back"
            label="Go back"
            variant="filled"
            onPress={() => router.back()}
          />
        </SafeAreaView>
      </View>
    );
  }

  const availableStock = item.stock_quantity - item.reserved_quantity;

  const unavailable =
    item.status !== "active" ||
    (item.listing_type === "stock" && availableStock <= 0);
  const inCart = cartIds.has(item.id);

  const details: { label: string; value: string }[] = [
    {
      label: "Listing Type",
      value: item.listing_type === "stock" ? "Stock" : "Used (One-off)",
    },
    ...(item.listing_type === "stock"
      ? [
          {
            label: "Available Stock",
            value: `${Math.max(0, availableStock)} units`,
          },
        ]
      : []),
    { label: "Condition", value: CONDITION_LABEL[item.condition] },
    ...(item.category
      ? [{ label: "Category", value: item.category.name }]
      : []),
    ...(item.location ? [{ label: "Location", value: item.location }] : []),
  ];

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Product gallery */}
        <View style={styles.gallery}>
          {item.images.length > 0 ? (
            <FlatList
              data={item.images}
              keyExtractor={(uri, i) => `${i}-${uri}`}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={onScrollEnd}
              initialNumToRender={1}
              maxToRenderPerBatch={1}
              windowSize={3}
              removeClippedSubviews
              renderItem={({ item: uri, index: imageIndex }) => {
                const imageUri = getGalleryImageUri(imageIndex) || uri;

                return (
                  <Image
                    source={{ uri: imageUri }}
                    style={{ width, height: width }}
                    contentFit="cover"
                    transition={150}
                    cachePolicy="memory-disk"
                    recyclingKey={imageUri}
                    allowDownscaling
                  />
                );
              }}
            />
          ) : (
            <View style={[styles.noImage, { width, height: width }]}>
              <Ionicons
                name="image-outline"
                size={64}
                color={theme.colors.disabled}
              />
              <Text style={styles.noImageText}>No image available</Text>
            </View>
          )}

          {item.images.length > 1 && (
            <View style={styles.galleryCounter}>
              <Text style={styles.galleryCounterText}>
                {index + 1} / {item.images.length}
              </Text>
            </View>
          )}

          <SafeAreaView
            edges={["top"]}
            style={styles.topBar}
            pointerEvents="box-none"
          >
            <IconButton
              icon="arrow-back"
              label="Go back"
              variant="filled"
              onPress={() => router.back()}
            />

            {!isOwner && (
              <View style={styles.topActions}>
                <FavoriteButton
                  listingId={item.id}
                  sellerId={item.seller_id}
                  size={44}
                />
                <View style={styles.menuCircle}>
                  <SafetyMenu
                    targetUserId={item.seller_id}
                    targetName={item.seller?.full_name}
                    targetAvatarUrl={item.seller?.avatar_url}
                    listingId={item.id}
                    listingTitle={item.title}
                    onBlocked={() => router.back()}
                  />
                </View>
              </View>
            )}
          </SafeAreaView>
        </View>

        {/* Product information */}
        <View style={styles.productCard}>
          <View style={styles.priceHeader}>
            <View style={styles.priceContainer}>
              <PriceDisplay value={item.price} decimals={2} size="lg" />
            </View>

            {item.listing_type === "stock" && (
              <View style={styles.typeBadge}>
                <Ionicons
                  name="cube-outline"
                  size={13}
                  color={theme.colors.primary}
                />
                <Text style={styles.typeBadgeText}>Stock item</Text>
              </View>
            )}
          </View>

          <Text style={styles.title}>{item.title}</Text>

          <View style={styles.productMeta}>
            <View style={styles.metaItem}>
              <Ionicons name="star" size={16} color="#F5A623" />
              <Text style={styles.metaText}>
                {productRating.count > 0
                  ? `${productRating.average.toFixed(1)} (${productRating.count} reviews)`
                  : "No reviews yet"}
              </Text>
            </View>

            <View style={styles.metaDivider} />

            <Text style={styles.metaText}>
              Posted {timeAgo(item.created_at)}
            </Text>
          </View>

          <View style={styles.statusRow}>
            {item.status === "sold" && (
              <View style={styles.statusBadgeDanger}>
                <Text style={styles.statusBadgeDangerText}>Sold</Text>
              </View>
            )}

            {item.status === "active" &&
              item.listing_type === "stock" &&
              availableStock <= 0 && (
                <View style={styles.statusBadgeDanger}>
                  <Text style={styles.statusBadgeDangerText}>Out of stock</Text>
                </View>
              )}

            {item.status === "active" && !unavailable && (
              <View style={styles.statusBadgeSuccess}>
                <View style={styles.statusDot} />
                <Text style={styles.statusBadgeSuccessText}>Available</Text>
              </View>
            )}
          </View>
        </View>

        {/* Product details */}
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>Product details</Text>
          </View>

          {details.map((detail, i) => (
            <View
              key={detail.label}
              style={[
                styles.detailRow,
                i < details.length - 1 && styles.detailDivider,
              ]}
            >
              <Text style={styles.detailLabel}>{detail.label}</Text>
              <Text style={styles.detailValue} numberOfLines={2}>
                {detail.value}
              </Text>
            </View>
          ))}
        </View>

        {/* Description */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Description</Text>

          {!!item.description ? (
            <Text style={styles.desc}>{item.description}</Text>
          ) : (
            <Text style={styles.emptyText}>
              No description provided by the seller.
            </Text>
          )}
        </View>

        {/* Seller information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Seller information</Text>

          <Pressable
            style={styles.sellerCard}
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: "/seller-profile/[id]",
                params: { id: item.seller_id },
              })
            }
          >
            <Avatar
              uri={item.seller?.avatar_url}
              name={item.seller?.full_name}
              size={52}
              borderUri={sellerBorderUri}
            />

            <View style={styles.sellerInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.sellerName} numberOfLines={1}>
                  {item.seller?.full_name ?? "User"}
                </Text>
                {item.seller?.is_student_verified && <StudentBadge />}
              </View>

              <Text style={styles.sellerMeta}>
                {item.seller?.is_student_verified
                  ? item.seller.university || "Verified student"
                  : "Not verified as student"}
              </Text>

              <View style={styles.sellerRating}>
                <Ionicons name="star" size={14} color="#F5A623" />
                <Text style={styles.sellerRatingText}>
                  {sellerRating.count > 0
                    ? `${sellerRating.average.toFixed(1)} (${sellerRating.count} reviews)`
                    : "No reviews yet"}
                </Text>
              </View>
            </View>

            <View style={styles.viewProfile}>
              <Text style={styles.viewProfileText}>View</Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.colors.primary}
              />
            </View>
          </Pressable>

          {sellerBadges.length > 0 && (
            <View style={styles.sellerBadgesSection}>
              <Text style={styles.sellerBadgesTitle}>Seller achievements</Text>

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
                      <Ionicons name="ribbon" size={15} color={colors.icon} />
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

        {/* Product reviews */}
        <View style={styles.section}>
          <View style={styles.reviewHeader}>
            <Text style={styles.sectionTitle}>Product reviews</Text>
            <Text style={styles.reviewCount}>
              {productReviews.length} reviews
            </Text>
          </View>

          {productReviews.length === 0 ? (
            <View style={styles.emptyReviews}>
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={30}
                color={theme.colors.disabled}
              />
              <Text style={styles.emptyText}>No product reviews yet.</Text>
            </View>
          ) : (
            productReviews.map((review) => (
              <View key={review.id} style={styles.productReview}>
                <View style={styles.productReviewTop}>
                  <Avatar
                    uri={review.buyer?.avatar_url}
                    name={review.buyer?.full_name}
                    size={40}
                  />

                  <View style={styles.productReviewInfo}>
                    <Text style={styles.sellerName} numberOfLines={1}>
                      {review.buyer?.full_name ?? "UniHub Buyer"}
                    </Text>
                    <Text style={styles.sellerMeta}>
                      {new Date(review.created_at).toLocaleDateString()}
                    </Text>
                  </View>

                  <View style={styles.reviewStars}>
                    {Array.from({ length: 5 }, (_, i) => (
                      <Ionicons
                        key={i}
                        name={i < review.rating ? "star" : "star-outline"}
                        size={14}
                        color="#F5A623"
                      />
                    ))}
                  </View>
                </View>

                {!!review.comment && (
                  <Text style={styles.desc}>{review.comment}</Text>
                )}
              </View>
            ))
          )}
        </View>

        {/* Owner management */}
        {isOwner && (
          <>
            {!isReadOnly && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Manage listing</Text>

                <View style={styles.manage}>
                  <MenuRow
                    icon="create-outline"
                    label="Edit listing"
                    onPress={() =>
                      router.push({
                        pathname: "/sell",
                        params: { id: item.id },
                      })
                    }
                  />

                  {item.listing_type === "stock" && (
                    <View style={styles.restockSection}>
                      <Text style={styles.sectionTitle}>Restock inventory</Text>

                      <Text style={styles.sellerMeta}>
                        Current stock: {item.stock_quantity} units
                      </Text>

                      <TextField
                        label="Additional quantity"
                        value={restockQuantity}
                        onChangeText={setRestockQuantity}
                        placeholder="Enter quantity"
                        keyboardType="number-pad"
                        maxLength={6}
                      />

                      <Button
                        title="Add Stock"
                        loading={restocking}
                        disabled={restocking}
                        onPress={handleRestock}
                      />
                    </View>
                  )}

                  {item.listing_type === "used" && (
                    <MenuRow
                      icon={
                        item.status === "sold"
                          ? "refresh-outline"
                          : "checkmark-done-outline"
                      }
                      label={
                        item.status === "sold"
                          ? "Reactivate listing"
                          : "Mark as sold"
                      }
                      divider
                      onPress={toggleSold}
                    />
                  )}

                  <MenuRow
                    icon="trash-outline"
                    label="Delete listing"
                    destructive
                    divider
                    onPress={() => setDeleteOpen(true)}
                  />
                </View>
              </View>
            )}

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                Messages about this item ({inquiries.length})
              </Text>

              {inquiries.length === 0 ? (
                <Text style={styles.emptyText}>
                  No one has messaged you about this item yet.
                </Text>
              ) : (
                inquiries.map((conversation) => (
                  <Pressable
                    key={conversation.id}
                    style={styles.inquiry}
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: "/chat/[id]",
                        params: { id: conversation.id },
                      })
                    }
                  >
                    <Avatar
                      uri={conversation.buyer?.avatar_url}
                      name={conversation.buyer?.full_name}
                      size={40}
                    />

                    <View style={styles.sellerInfo}>
                      <Text style={styles.sellerName} numberOfLines={1}>
                        {conversation.buyer?.full_name ?? "User"}
                      </Text>
                      <Text style={styles.sellerMeta} numberOfLines={1}>
                        {conversation.last_message}
                      </Text>
                    </View>

                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={theme.colors.disabled}
                    />
                  </Pressable>
                ))
              )}
            </View>
          </>
        )}

        <View style={{ height: 12 }} />
      </ScrollView>

      {/* Sticky bottom action bar */}
      <SafeAreaView edges={["bottom"]} style={styles.bottom}>
        {isOwner ? (
          isReadOnly ? (
            <Text style={styles.ownerNote}>
              Your account is in read-only mode. You can view your listing but
              cannot edit it.
            </Text>
          ) : (
            <Button
              title="Edit listing"
              onPress={() =>
                router.push({
                  pathname: "/sell",
                  params: { id: item.id },
                })
              }
            />
          )
        ) : (
          <View style={styles.actions}>
            <Pressable
              style={styles.chatAction}
              disabled={isReadOnly || contacting}
              onPress={onContact}
            >
              {contacting ? (
                <Skeleton width={22} height={22} radius={6} />
              ) : (
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={21}
                  color={theme.colors.primary}
                />
              )}
              <Text style={styles.chatActionText}>Chat</Text>
            </Pressable>

            <View style={styles.cartAction}>
              <Button
                title={inCart ? "View cart" : "Add to cart"}
                variant="outline"
                disabled={unavailable || isReadOnly}
                onPress={async () => {
                  if (isReadOnly) {
                    toast.error("Your account is in read-only mode.");
                    return;
                  }

                  if (inCart) {
                    router.push("/cart");
                  } else if (await toggleCart(item.id)) {
                    toast.success("Added to cart");
                  }
                }}
              />
            </View>
          </View>
        )}
      </SafeAreaView>

      {isOwner && !isReadOnly && (
        <DeleteListingSheet
          visible={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          listing={{
            title: item.title,
            price: item.price,
            image: item.thumbnail_images?.[0] || item.images[0],
          }}
          onConfirm={performDelete}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingBottom: 130,
    gap: theme.spacing.sm,
  },
  gallery: {
    position: "relative",
    backgroundColor: theme.colors.placeholder,
  },
  noImage: {
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
  },
  noImageText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
  },
  topActions: {
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  menuCircle: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
    ...theme.shadow.card,
  },
  galleryCounter: {
    position: "absolute",
    right: theme.spacing.lg,
    bottom: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.overlay,
  },
  galleryCounterText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.white,
  },
  productCard: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
  },
  priceHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  priceContainer: {
    flex: 1,
  },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primarySoft,
  },
  typeBadgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.primary,
  },
  title: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.xl,
    lineHeight: 29,
    color: theme.colors.text,
  },
  productMeta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: theme.spacing.md,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  metaText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  metaDivider: {
    width: 1,
    height: 14,
    backgroundColor: theme.colors.border,
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  statusBadgeDanger: {
    alignSelf: "flex-start",
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.dangerSoft,
  },
  statusBadgeDangerText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.danger,
  },
  statusBadgeSuccess: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.successSoft,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.success,
  },
  statusBadgeSuccessText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.success,
  },
  section: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  detailDivider: {
    borderBottomWidth: theme.border.width,
    borderBottomColor: theme.colors.border,
  },
  detailLabel: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  detailValue: {
    flexShrink: 1,
    textAlign: "right",
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  desc: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    lineHeight: 24,
    color: theme.colors.text,
  },
  emptyText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 21,
    color: theme.colors.textMuted,
  },
  sellerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  sellerInfo: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
  },
  sellerName: {
    flexShrink: 1,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  sellerMeta: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  sellerRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  sellerRatingText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  viewProfile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  viewProfileText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.primary,
  },
  sellerBadgesSection: {
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.md,
    borderTopWidth: theme.border.width,
    borderTopColor: theme.colors.border,
  },
  sellerBadgesTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  sellerBadgesList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.xs,
  },
  sellerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    borderWidth: 1,
  },
  sellerBadgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
  },
  reviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reviewCount: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  emptyReviews: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  productReview: {
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: theme.border.width,
    borderBottomColor: theme.colors.border,
  },
  productReviewTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  productReviewInfo: {
    flex: 1,
    gap: 3,
  },
  reviewStars: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  manage: {
    overflow: "hidden",
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
  },
  restockSection: {
    gap: theme.spacing.md,
    marginTop: theme.spacing.md,
    padding: theme.spacing.lg,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
  },
  inquiry: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
    borderTopWidth: theme.border.width,
    borderTopColor: theme.colors.border,
    ...theme.shadow.raised,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  chatAction: {
    minWidth: 64,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: theme.spacing.xs,
  },
  chatActionText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.primary,
  },
  cartAction: {
    flex: 1,
  },
  ownerNote: {
    textAlign: "center",
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    paddingVertical: theme.spacing.md,
  },
});
