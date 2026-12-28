import { Avatar } from "@/components/Avatar";
import { IconButton } from "@/components/IconButton";
import { ListingCard } from "@/components/ListingCard";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getOrCreateConversation } from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import { fetchSellerReviews, type SellerReview } from "@/lib/reviews";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { Listing } from "@/types/listing";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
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
  shop_name: string | null;
  shop_avatar_url: string | null;
  shop_cover_url: string | null;
  shop_description: string | null;
  shop_link: string | null;
  shop_location: string | null;
  shop_contact_preference: string | null;
  shop_operating_days: string | null;
  shop_policies: string | null;
};

type SellerListing = Listing & {
  status: "active" | "sold" | "hidden";
  category_id: number | null;
};

type SellerBadge = {
  id: string;
  name: string;
  description: string | null;
};

type ShopTab = "products" | "categories" | "reviews";
type SortMode = "latest" | "price-low" | "price-high";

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
  const { session } = useAuth();
  const [openingChat, setOpeningChat] = useState(false);

  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [sellerBorderUri, setSellerBorderUri] = useState<string | null>(null);
  const [reviews, setReviews] = useState<SellerReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [listings, setListings] = useState<SellerListing[]>([]);
  const [sellerBadges, setSellerBadges] = useState<SellerBadge[]>([]);
  const [activeTab, setActiveTab] = useState<ShopTab>("products");
  const [sortMode, setSortMode] = useState<SortMode>("latest");
  const [productSearch, setProductSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );
  const [categories, setCategories] = useState<
    { id: number; name: string; icon: string | null }[]
  >([]);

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
                "id, full_name, avatar_url, is_student_verified, university, created_at, shop_name, shop_avatar_url, shop_cover_url, shop_description, shop_link, shop_location, shop_contact_preference, shop_operating_days, shop_policies",
              )
              .eq("id", id)
              .single(),
            fetchSellerReviews(id),
            supabase
              .from("listings")
              .select(
                "id, title, price, images, thumbnail_images, condition, location, created_at, seller_id, listing_type, stock_quantity, reserved_quantity, status, category_id, seller:profiles!listings_seller_id_fkey(full_name, avatar_url, is_student_verified, university)",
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

        const { data: equippedBorder, error: equippedError } = await supabase
          .from("user_avatar_border_equipped")
          .select("border_id")
          .eq("user_id", profileResult.data.id)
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
          setProfile(profileResult.data as SellerProfile);
          setSellerBorderUri(borderUri);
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
          setError(false);
        }
        const { data: categoryData, error: categoryError } = await supabase
          .from("categories")
          .select("id, name, icon")
          .order("name", { ascending: true });

        if (categoryError) {
          console.error("Failed to load categories:", categoryError);
        } else {
          setCategories(categoryData ?? []);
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

  const isOwnShop = session?.user.id === profile?.id;

  const handleChat = async () => {
    if (!session?.user.id) {
      toast.error("Please sign in to chat with this seller.");
      return;
    }

    if (isOwnShop) return;

    const firstListing = availableListings[0];

    if (!firstListing) {
      toast.error("This seller has no available products to start a chat.");
      return;
    }

    try {
      setOpeningChat(true);

      const conversationId = await getOrCreateConversation(firstListing.id);

      router.push({
        pathname: "/chat/[id]",
        params: { id: conversationId },
      });
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    } finally {
      setOpeningChat(false);
    }
  };

  const sortedListings = useMemo(() => {
    const query = productSearch.trim().toLowerCase();

    const result = availableListings.filter((item) => {
      const matchesSearch = item.title.toLowerCase().includes(query);

      const matchesCategory =
        selectedCategoryId === null || item.category_id === selectedCategoryId;

      return matchesSearch && matchesCategory;
    });

    if (sortMode === "price-low") {
      result.sort((a, b) => Number(a.price) - Number(b.price));
    }

    if (sortMode === "price-high") {
      result.sort((a, b) => Number(b.price) - Number(a.price));
    }

    return result;
  }, [availableListings, productSearch, selectedCategoryId, sortMode]);

  const openListing = (item: SellerListing) =>
    router.push({
      pathname: "/listing/[id]",
      params: { id: item.id },
    });

  const renderProductGrid = (items: SellerListing[], sold = false) => {
    if (items.length === 0) {
      return (
        <View style={styles.emptyProducts}>
          <Ionicons
            name="storefront-outline"
            size={30}
            color={theme.colors.disabled}
          />
          <Text style={styles.muted}>
            {sold ? "No sold items yet." : "No products available right now."}
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.productsGrid}>
        {items.map((item) => (
          <View key={item.id} style={styles.productCell}>
            <View style={sold ? styles.soldProduct : undefined}>
              <ListingCard item={item} onPress={() => openListing(item)} />
              {sold && (
                <View style={styles.soldBadge}>
                  <Text style={styles.soldBadgeText}>
                    {item.listing_type === "used" ? "SOLD" : "OUT OF STOCK"}
                  </Text>
                </View>
              )}
            </View>
          </View>
        ))}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.topBar}>
          <IconButton
            icon="arrow-back"
            label="Go back"
            onPress={() => router.back()}
          />
          <Text style={styles.topBarTitle}>Shop</Text>
          <View style={styles.topBarSpacer} />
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
        <View style={styles.topBar}>
          <IconButton
            icon="arrow-back"
            label="Go back"
            onPress={() => router.back()}
          />
          <Text style={styles.topBarTitle}>Shop</Text>
          <View style={styles.topBarSpacer} />
        </View>
        <View style={styles.empty}>
          <Ionicons
            name="person-outline"
            size={42}
            color={theme.colors.disabled}
          />
          <Text style={styles.emptyTitle}>Shop unavailable</Text>
          <Text style={styles.muted}>
            This seller shop could not be loaded.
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
        <View style={styles.topBar}>
          <IconButton
            icon="arrow-back"
            label="Go back"
            onPress={() => router.back()}
          />
          <Text style={styles.topBarTitle}>Shop</Text>
          <View style={styles.topBarSpacer} />
        </View>

        {/* Shop information */}
        <View style={styles.shopCard}>
          <View style={styles.shopCover}>
            {profile.shop_cover_url ? (
              <Image
                source={{ uri: profile.shop_cover_url }}
                style={styles.shopCoverImage}
              />
            ) : (
              <View style={styles.shopCoverPlaceholder}>
                <Ionicons
                  name="storefront-outline"
                  size={36}
                  color={theme.colors.textMuted}
                />
                <Text style={styles.muted}>Shop Cover</Text>
              </View>
            )}
          </View>

          <View style={styles.shopIdentity}>
            <Avatar
              uri={profile.shop_avatar_url ?? profile.avatar_url}
              name={profile.shop_name ?? profile.full_name}
              size={76}
              borderUri={sellerBorderUri}
            />

            <View style={styles.shopIdentityInfo}>
              <Text style={styles.shopName}>
                {profile.shop_name?.trim() || profile.full_name || "Shop"}
              </Text>

              <Text style={styles.muted}>
                Seller: {profile.full_name ?? "User"}
              </Text>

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
            </View>
          </View>

          {!!profile.shop_description && (
            <Text style={styles.shopDescription}>
              {profile.shop_description}
            </Text>
          )}

          {!!profile.shop_link && (
            <Text
              style={styles.shopLink}
              onPress={() => {
                const url = /^https?:\/\//i.test(profile.shop_link!)
                  ? profile.shop_link!
                  : `https://${profile.shop_link}`;

                Linking.openURL(url).catch(() => {
                  console.error("Unable to open shop link");
                });
              }}
            >
              <Ionicons
                name="link-outline"
                size={14}
                color={theme.colors.primary}
              />{" "}
              {profile.shop_link}
            </Text>
          )}

          {!!memberSince && (
            <Text style={styles.muted}>Member since {memberSince}</Text>
          )}

          <TouchableOpacity
            style={styles.moreDetailsButton}
            onPress={() =>
              router.push({
                pathname: "/shop-details/[id]",
                params: { id: profile.id },
              })
            }
            activeOpacity={0.75}
          >
            <View style={styles.moreDetailsLeft}>
              <Ionicons
                name="information-circle-outline"
                size={21}
                color={theme.colors.primary}
              />
              <Text style={styles.moreDetailsText}>More Shop Details</Text>
            </View>

            <Ionicons
              name="chevron-forward"
              size={19}
              color={theme.colors.textMuted}
            />
          </TouchableOpacity>

          {/* Approved seller badges */}
          {sellerBadges.length > 0 && (
            <View style={styles.achievements}>
              <Text style={styles.achievementTitle}>Seller Achievements</Text>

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

        <View style={styles.tabBar}>
          {(
            [
              ["products", "Products"],
              ["categories", "Categories"],
              ["reviews", "Reviews"],
            ] as [ShopTab, string][]
          ).map(([tab, label]) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.activeTab]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === tab && styles.activeTabText,
                ]}
              >
                {label}
              </Text>

              {activeTab === tab && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
          ))}
        </View>

        {activeTab === "products" && (
          <>
            <View style={styles.searchContainer}>
              <Ionicons
                name="search-outline"
                size={20}
                color={theme.colors.textMuted}
              />

              <TextInput
                style={styles.searchInput}
                placeholder="Search products in this shop..."
                placeholderTextColor={theme.colors.textMuted}
                value={productSearch}
                onChangeText={setProductSearch}
                returnKeyType="search"
                autoCapitalize="none"
                autoCorrect={false}
              />

              {!!productSearch && (
                <TouchableOpacity
                  onPress={() => setProductSearch("")}
                  accessibilityRole="button"
                  accessibilityLabel="Clear product search"
                >
                  <Ionicons
                    name="close-circle"
                    size={19}
                    color={theme.colors.textMuted}
                  />
                </TouchableOpacity>
              )}
            </View>

            {selectedCategoryId !== null && (
              <View style={styles.activeCategoryContainer}>
                <View style={styles.activeCategoryChip}>
                  <Ionicons
                    name="pricetag-outline"
                    size={15}
                    color={theme.colors.primary}
                  />

                  <Text style={styles.activeCategoryText}>
                    {categories.find(
                      (category) => category.id === selectedCategoryId,
                    )?.name ?? "Selected Category"}
                  </Text>

                  <TouchableOpacity
                    onPress={() => setSelectedCategoryId(null)}
                    accessibilityRole="button"
                    accessibilityLabel="Clear category filter"
                    hitSlop={8}
                  >
                    <Ionicons
                      name="close-circle"
                      size={18}
                      color={theme.colors.primary}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>
                  {selectedCategoryId === null
                    ? "All Products"
                    : (categories.find((item) => item.id === selectedCategoryId)
                        ?.name ?? "Products")}
                </Text>

                <Text style={styles.sectionSubtitle}>
                  {sortedListings.length} products available
                </Text>
              </View>

              <TouchableOpacity
                style={styles.sortButton}
                onPress={() =>
                  setSortMode((current) =>
                    current === "latest"
                      ? "price-low"
                      : current === "price-low"
                        ? "price-high"
                        : "latest",
                  )
                }
                activeOpacity={0.75}
              >
                <Ionicons
                  name="swap-vertical"
                  size={16}
                  color={theme.colors.text}
                />

                <Text style={styles.sortText}>
                  {sortMode === "latest"
                    ? "Latest"
                    : sortMode === "price-low"
                      ? "Price: Low"
                      : "Price: High"}
                </Text>
              </TouchableOpacity>
            </View>

            {renderProductGrid(sortedListings)}

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Sold / Out of Stock</Text>
                <Text style={styles.sectionSubtitle}>
                  {soldListings.length} items
                </Text>
              </View>
            </View>

            {renderProductGrid(soldListings, true)}
          </>
        )}

        {activeTab === "categories" && (
          <View style={styles.categoriesSection}>
            <View>
              <Text style={styles.sectionTitle}>Shop by Category</Text>
              <Text style={styles.sectionSubtitle}>
                Browse products by their category.
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.categoryItem,
                selectedCategoryId === null && styles.categoryItemActive,
              ]}
              onPress={() => {
                setSelectedCategoryId(null);
                setActiveTab("products");
              }}
              activeOpacity={0.75}
            >
              <View style={styles.categoryIcon}>
                <Ionicons
                  name="grid-outline"
                  size={23}
                  color={theme.colors.primary}
                />
              </View>

              <View style={styles.categoryInfo}>
                <Text style={styles.categoryName}>All Products</Text>
                <Text style={styles.categoryCount}>
                  {availableListings.length} products
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={19}
                color={theme.colors.textMuted}
              />
            </TouchableOpacity>

            {categories
              .filter((category) =>
                availableListings.some(
                  (item) => item.category_id === category.id,
                ),
              )
              .map((category) => {
                const count = availableListings.filter(
                  (item) => item.category_id === category.id,
                ).length;

                return (
                  <TouchableOpacity
                    key={category.id}
                    style={styles.categoryItem}
                    onPress={() => {
                      setSelectedCategoryId(category.id);
                      setActiveTab("products");
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={styles.categoryIcon}>
                      {category.icon ? (
                        <Ionicons
                          name={category.icon as keyof typeof Ionicons.glyphMap}
                          size={23}
                          color={theme.colors.primary}
                        />
                      ) : (
                        <Ionicons
                          name="pricetag-outline"
                          size={23}
                          color={theme.colors.primary}
                        />
                      )}
                    </View>

                    <View style={styles.categoryInfo}>
                      <Text style={styles.categoryName}>{category.name}</Text>
                      <Text style={styles.categoryCount}>
                        {count} {count === 1 ? "product" : "products"}
                      </Text>
                    </View>

                    <Ionicons
                      name="chevron-forward"
                      size={19}
                      color={theme.colors.textMuted}
                    />
                  </TouchableOpacity>
                );
              })}

            {categories.filter((category) =>
              availableListings.some(
                (item) => item.category_id === category.id,
              ),
            ).length === 0 && (
              <View style={styles.emptyProducts}>
                <Ionicons
                  name="grid-outline"
                  size={30}
                  color={theme.colors.disabled}
                />
                <Text style={styles.muted}>
                  This seller has no product categories yet.
                </Text>
              </View>
            )}
          </View>
        )}

        {activeTab === "reviews" && (
          <View style={styles.reviewsSection}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Buyer Reviews</Text>
                <Text style={styles.sectionSubtitle}>
                  {reviews.length > 0
                    ? `${averageRating.toFixed(1)} average rating · ${reviews.length} reviews`
                    : "No reviews yet"}
                </Text>
              </View>
              <View style={styles.ratingPill}>
                <Ionicons name="star" size={14} color={theme.colors.accent} />
                <Text style={styles.ratingPillText}>
                  {reviews.length > 0 ? averageRating.toFixed(1) : "—"}
                </Text>
              </View>
            </View>

            {reviews.length === 0 ? (
              <View style={styles.emptyReviews}>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={34}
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
                            name={
                              star <= review.rating ? "star" : "star-outline"
                            }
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
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  content: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.md,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
  },
  topBarTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.xl,
    color: theme.colors.text,
  },
  topBarSpacer: { width: 40 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  shopHeader: {
    padding: theme.spacing.lg,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    gap: theme.spacing.lg,
  },
  shopIdentityText: { flex: 1, gap: theme.spacing.xs },
  shopName: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.xl,
    color: theme.colors.text,
  },
  shopMeta: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
    flexShrink: 1,
  },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
    flexWrap: "wrap",
    marginTop: 6,
  },
  shopStats: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingTop: theme.spacing.md,
    borderTopWidth: theme.border.width,
    borderTopColor: theme.colors.border,
  },
  statItem: { flex: 1, alignItems: "center", gap: 3 },
  statValue: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  statLabel: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  statDivider: {
    width: theme.border.width,
    height: 30,
    backgroundColor: theme.colors.border,
  },
  achievements: { gap: theme.spacing.sm },
  achievementTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  sellerBadgesList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  sellerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  sellerBadgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    overflow: "hidden",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.md,
    position: "relative",
  },
  activeTab: { backgroundColor: theme.colors.background },
  tabText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  activeTabText: {
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.primary,
  },
  tabIndicator: {
    position: "absolute",
    bottom: 0,
    left: 12,
    right: 12,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    backgroundColor: theme.colors.primary,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  sectionSubtitle: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  sortText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.text,
  },
  productsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -theme.spacing.xs,
  },
  productCell: {
    width: "50%",
    paddingHorizontal: theme.spacing.xs,
    paddingBottom: theme.spacing.md,
  },
  soldProduct: { position: "relative" },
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
  emptyProducts: {
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.xl,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
  },
  reviewsSection: { gap: theme.spacing.md },
  ratingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: theme.colors.surface,
  },
  ratingPillText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  reviewCard: {
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    gap: theme.spacing.md,
  },
  reviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  buyerInfo: { flex: 1, gap: 4 },
  buyerName: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  reviewStars: { flexDirection: "row", gap: 2 },
  reviewDate: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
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
  reviewProductInfo: { flex: 1, gap: 4 },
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
  comment: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    lineHeight: 22,
    color: theme.colors.text,
  },
  emptyReviews: {
    alignItems: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.xl,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.xl,
  },
  emptyTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  muted: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
    textAlign: "center",
  },
  chatButton: {
    minHeight: 46,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  },
  chatButtonDisabled: {
    opacity: 0.5,
  },
  chatButtonText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: "#FFFFFF",
  },
  searchContainer: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },

  searchInput: {
    flex: 1,
    minHeight: 44,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.text,
    paddingVertical: 0,
  },
  categoryFilterContainer: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 10,
  },

  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  categoryChipActive: {
    backgroundColor: "#111827",
    borderColor: "#111827",
  },

  categoryChipText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#4B5563",
  },

  categoryChipTextActive: {
    color: "#FFFFFF",
  },

  shopInformation: {
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.md,
    borderTopWidth: theme.border.width,
    borderTopColor: theme.colors.border,
  },
  shopCard: {
    borderRadius: theme.radius.lg,
    overflow: "hidden",
    backgroundColor: theme.colors.surface,
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
  },

  shopCover: {
    width: "100%",
    height: 150,
    backgroundColor: theme.colors.background,
  },

  shopCoverImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },

  shopCoverPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.xs,
  },

  shopIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },

  shopIdentityInfo: {
    flex: 1,
    gap: 2,
    alignItems: "flex-start",
  },

  shopDescription: {
    paddingHorizontal: theme.spacing.lg,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 21,
    color: theme.colors.text,
  },

  shopLink: {
    paddingHorizontal: theme.spacing.lg,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },

  moreDetailsButton: {
    marginHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: theme.colors.background,
  },

  moreDetailsLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },

  moreDetailsText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },
  categoriesSection: {
    gap: theme.spacing.md,
  },

  categoryItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
  },

  categoryItemActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primarySoft,
  },

  categoryIcon: {
    width: 46,
    height: 46,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primarySoft,
  },

  categoryEmoji: {
    fontSize: 23,
  },

  categoryInfo: {
    flex: 1,
    gap: 3,
  },

  categoryName: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },

  categoryCount: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },

  activeCategoryContainer: {
    flexDirection: "row",
    alignItems: "center",
  },

  activeCategoryChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primarySoft,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },

  activeCategoryText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.primary,
  },
});
