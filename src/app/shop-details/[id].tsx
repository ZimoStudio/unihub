import { Avatar } from "@/components/Avatar";
import { IconButton } from "@/components/IconButton";
import { Screen } from "@/components/Screen";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { getAuthErrorMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type ShopDetailsData = {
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

type DetailItemProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  value: string | null;
};

function DetailItem({ icon, title, value }: DetailItemProps) {
  return (
    <View style={styles.detailItem}>
      <View style={styles.detailIcon}>
        <Ionicons name={icon} size={19} color={theme.colors.primary} />
      </View>

      <View style={styles.detailContent}>
        <Text style={styles.detailTitle}>{title}</Text>
        <Text style={styles.detailValue}>
          {value?.trim() || "Not provided by seller"}
        </Text>
      </View>
    </View>
  );
}

function InfoSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeading}>
        <View style={styles.sectionIcon}>
          <Ionicons name={icon} size={18} color={theme.colors.primary} />
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export default function ShopDetails() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [shop, setShop] = useState<ShopDetailsData | null>(null);
  const [sellerBorderUri, setSellerBorderUri] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadShopDetails = async () => {
      if (!id) {
        setShop(null);
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from("profiles")
          .select(
            "id, full_name, avatar_url, is_student_verified, university, created_at, shop_name, shop_avatar_url, shop_cover_url, shop_description, shop_link, shop_location, shop_contact_preference, shop_operating_days, shop_policies",
          )
          .eq("id", id)
          .single();

        if (error) throw error;

        const { data: equippedBorder, error: equippedError } = await supabase
          .from("user_avatar_border_equipped")
          .select("border_id")
          .eq("user_id", data.id)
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
          setShop(data as ShopDetailsData);
          setSellerBorderUri(borderUri);
        }
      } catch (error) {
        if (active) {
          toast.error(getAuthErrorMessage(error));
          setShop(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadShopDetails();

    return () => {
      active = false;
    };
  }, [id]);

  const openShopLink = async () => {
    if (!shop?.shop_link) return;

    const url = /^https?:\/\//i.test(shop.shop_link)
      ? shop.shop_link
      : `https://${shop.shop_link}`;

    try {
      await Linking.openURL(url);
    } catch {
      toast.error("Unable to open this shop link.");
    }
  };

  const memberSince = shop?.created_at
    ? new Date(shop.created_at).toLocaleDateString("en-MY", {
        month: "long",
        year: "numeric",
      })
    : null;

  const header = (
    <View style={styles.header}>
      <IconButton
        icon="arrow-back"
        label="Go back"
        onPress={() => router.back()}
      />
      <Text style={styles.headerTitle}>Shop Details</Text>
      <View style={styles.headerSpacer} />
    </View>
  );

  if (loading) {
    return (
      <Screen align="top">
        {header}
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  if (!shop) {
    return (
      <Screen align="top">
        {header}
        <View style={styles.empty}>
          <Ionicons
            name="storefront-outline"
            size={42}
            color={theme.colors.disabled}
          />
          <Text style={styles.emptyTitle}>Shop unavailable</Text>
          <Text style={styles.emptyText}>
            This seller&apos;s shop information could not be loaded.
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen align="top">
      {header}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* Shop cover */}
        <View style={styles.cover}>
          {shop.shop_cover_url ? (
            <Image
              source={{ uri: shop.shop_cover_url }}
              style={styles.coverImage}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          ) : (
            <View style={styles.coverPlaceholder}>
              <Ionicons
                name="storefront-outline"
                size={38}
                color={theme.colors.disabled}
              />
              <Text style={styles.coverPlaceholderText}>Shop Cover</Text>
            </View>
          )}
        </View>

        {/* Shop identity */}
        <View style={styles.identityCard}>
          <View style={styles.identityRow}>
            <Avatar
              uri={shop.shop_avatar_url ?? shop.avatar_url}
              name={shop.shop_name ?? shop.full_name}
              size={68}
              borderUri={sellerBorderUri}
            />

            <View style={styles.identityInfo}>
              <Text style={styles.shopName}>
                {shop.shop_name?.trim() || shop.full_name || "Shop"}
              </Text>

              <Text style={styles.sellerName}>
                Seller: {shop.full_name ?? "User"}
              </Text>

              {shop.is_student_verified ? (
                <View style={styles.verifiedRow}>
                  <StudentBadge />
                  {!!shop.university && (
                    <Text style={styles.university} numberOfLines={2}>
                      {shop.university}
                    </Text>
                  )}
                </View>
              ) : (
                <Text style={styles.unverifiedText}>
                  Not verified as student
                </Text>
              )}
            </View>
          </View>

          {memberSince && (
            <View style={styles.memberRow}>
              <Ionicons
                name="calendar-outline"
                size={15}
                color={theme.colors.textMuted}
              />
              <Text style={styles.memberText}>Member since {memberSince}</Text>
            </View>
          )}
        </View>

        {/* About */}
        <InfoSection title="About This Shop" icon="information-circle-outline">
          <Text style={styles.description}>
            {shop.shop_description?.trim() ||
              "The seller has not added a shop description yet."}
          </Text>

          {shop.shop_link?.trim() ? (
            <Pressable
              style={styles.linkButton}
              onPress={openShopLink}
              accessibilityRole="link"
            >
              <View style={styles.linkIcon}>
                <Ionicons
                  name="link-outline"
                  size={18}
                  color={theme.colors.primary}
                />
              </View>

              <View style={styles.linkInfo}>
                <Text style={styles.linkLabel}>Shop Link</Text>
                <Text style={styles.linkText} numberOfLines={2}>
                  {shop.shop_link}
                </Text>
              </View>

              <Ionicons
                name="open-outline"
                size={17}
                color={theme.colors.primary}
              />
            </Pressable>
          ) : null}
        </InfoSection>

        {/* Shop information */}
        <InfoSection title="Shop Information" icon="storefront-outline">
          <DetailItem
            icon="location-outline"
            title="Shop Location"
            value={shop.shop_location}
          />

          <View style={styles.separator} />

          <DetailItem
            icon="chatbubble-ellipses-outline"
            title="Contact Preference"
            value={shop.shop_contact_preference}
          />

          <View style={styles.separator} />

          <DetailItem
            icon="calendar-outline"
            title="Operating Days"
            value={shop.shop_operating_days}
          />
        </InfoSection>

        {/* Policies */}
        <InfoSection title="Shop Policies" icon="document-text-outline">
          <Text style={styles.description}>
            {shop.shop_policies?.trim() ||
              "The seller has not provided any shop policies yet."}
          </Text>
        </InfoSection>

        <View style={styles.footer}>
          <Ionicons
            name="shield-checkmark-outline"
            size={16}
            color={theme.colors.textMuted}
          />
          <Text style={styles.footerText}>
            Shop information is provided by the seller.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    minHeight: 44,
  },
  headerTitle: {
    flex: 1,
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xl,
    color: theme.colors.text,
  },
  headerSpacer: {
    width: 40,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  cover: {
    height: 160,
    borderRadius: theme.radius.lg,
    overflow: "hidden",
    backgroundColor: theme.colors.placeholder,
  },
  coverImage: {
    width: "100%",
    height: "100%",
  },
  coverPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.xs,
  },
  coverPlaceholderText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  identityCard: {
    padding: theme.spacing.md,
    gap: theme.spacing.md,
    borderRadius: theme.radius.lg,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  identityInfo: {
    flex: 1,
    gap: 4,
  },
  shopName: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  sellerName: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  verifiedRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: theme.spacing.xs,
    marginTop: 3,
  },
  university: {
    flexShrink: 1,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  unverifiedText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
    paddingTop: theme.spacing.sm,
    borderTopWidth: theme.border.width,
    borderTopColor: theme.colors.border,
  },
  memberText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  section: {
    padding: theme.spacing.md,
    gap: theme.spacing.md,
    borderRadius: theme.radius.lg,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  sectionIcon: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primarySoft,
  },
  sectionTitle: {
    flex: 1,
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  description: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 23,
    color: theme.colors.text,
  },
  linkButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.sm,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.background,
  },
  linkIcon: {
    width: 34,
    height: 34,
    borderRadius: theme.radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primarySoft,
  },
  linkInfo: {
    flex: 1,
    gap: 3,
  },
  linkLabel: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.text,
  },
  linkText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.primary,
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.md,
  },
  detailIcon: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.background,
  },
  detailContent: {
    flex: 1,
    gap: 4,
    paddingTop: 2,
  },
  detailTitle: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  detailValue: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    lineHeight: 21,
    color: theme.colors.textMuted,
  },
  separator: {
    height: 1,
    backgroundColor: theme.colors.border,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.sm,
  },
  footerText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.xl,
  },
  emptyTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
  },
  emptyText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
    textAlign: "center",
    lineHeight: 21,
  },
});
