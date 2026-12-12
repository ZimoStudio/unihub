import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { IconButton } from "@/components/IconButton";
import { PriceDisplay } from "@/components/PriceDisplay";
import { SafetyMenu } from "@/components/SafetyMenu";
import { Skeleton } from "@/components/Skeleton";
import { StudentBadge } from "@/components/StudentBadge";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getOrCreateConversation } from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import { fetchListing } from "@/lib/listings";
import { toast } from "@/lib/toast";
import { ListingDetail } from "@/types/listing";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const CONDITION_LABEL = {
  new: "New",
  like_new: "Like new",
  used: "Used",
} as const;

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
  const { session } = useAuth();
  const { width } = useWindowDimensions();
  const [item, setItem] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [contacting, setContacting] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetchListing(id)
      .then(setItem)
      .catch((e) => {
        toast.error(getAuthErrorMessage(e));
        router.back();
      })
      .finally(() => setLoading(false));
  }, [id]);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));

  const onContact = async () => {
    if (!session || !item) return;
    setContacting(true);
    try {
      const convId = await getOrCreateConversation(
        item.id,
        item.seller_id,
        session.user.id,
      );
      router.push({ pathname: "/chat/[id]", params: { id: convId } });
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    } finally {
      setContacting(false);
    }
  };

  if (loading || !item) {
    return (
      <View style={styles.root}>
        <Skeleton width="100%" height={width} radius={0} />
        <View style={[styles.section, styles.sections]}>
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

  const isOwner = session?.user.id === item.seller_id;
  const unavailable = item.status !== "active";

  const details: { label: string; value: string }[] = [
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
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* Galeri */}
        <View>
          {item.images.length > 0 ? (
            <FlatList
              data={item.images}
              keyExtractor={(u, i) => `${i}-${u}`}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={onScrollEnd}
              renderItem={({ item: uri }) => (
                <Image
                  source={{ uri }}
                  style={{ width, height: width }}
                  contentFit="cover"
                  transition={150}
                />
              )}
            />
          ) : (
            <View style={[styles.noImage, { width, height: width }]}>
              <Ionicons
                name="image-outline"
                size={64}
                color={theme.colors.disabled}
              />
            </View>
          )}

          {item.images.length > 1 && (
            <View style={styles.counter}>
              <Text style={styles.counterText}>
                {index + 1}/{item.images.length}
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
              <View style={styles.menuCircle}>
                <SafetyMenu
                  targetUserId={item.seller_id}
                  targetName={item.seller?.full_name}
                  listingId={item.id}
                  onBlocked={() => router.back()}
                />
              </View>
            )}
          </SafeAreaView>
        </View>

        <View style={styles.sections}>
          {/* Harga dan tajuk */}
          <View style={styles.section}>
            <PriceDisplay value={item.price} decimals={2} size="lg" />
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.posted}>Posted {timeAgo(item.created_at)}</Text>
            {item.status === "sold" && (
              <View style={styles.soldBadge}>
                <Text style={styles.soldText}>Sold</Text>
              </View>
            )}
          </View>

          {/* Butiran */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Details</Text>
            {details.map((d, i) => (
              <View
                key={d.label}
                style={[
                  styles.detailRow,
                  i < details.length - 1 && styles.detailDivider,
                ]}
              >
                <Text style={styles.detailLabel}>{d.label}</Text>
                <Text style={styles.detailValue} numberOfLines={2}>
                  {d.value}
                </Text>
              </View>
            ))}
          </View>

          {/* Penerangan */}
          {!!item.description && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.desc}>{item.description}</Text>
            </View>
          )}

          {/* Penjual */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Seller</Text>
            <View style={styles.seller}>
              <Avatar
                uri={item.seller?.avatar_url}
                name={item.seller?.full_name}
                size={48}
              />
              <View style={styles.sellerInfo}>
                <View style={styles.nameRow}>
                  <Text style={styles.sellerName} numberOfLines={1}>
                    {item.seller?.full_name ?? "User"}
                  </Text>
                  {item.seller?.is_student_verified && <StudentBadge />}
                </View>
                {(!item.seller?.is_student_verified ||
                  !!item.seller.university) && (
                  <Text style={styles.sellerMeta}>
                    {item.seller?.is_student_verified
                      ? item.seller.university
                      : "Not verified as student"}
                  </Text>
                )}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Bar bawah */}
      <SafeAreaView edges={["bottom"]} style={styles.bottom}>
        {isOwner ? (
          <Text style={styles.ownerNote}>This is your own listing</Text>
        ) : (
          <Button
            title={unavailable ? "No longer available" : "Contact seller"}
            loading={contacting}
            disabled={unavailable}
            onPress={onContact}
          />
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
  noImage: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.placeholder,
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
  menuCircle: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
    ...theme.shadow.card,
  },
  counter: {
    position: "absolute",
    right: theme.spacing.lg,
    bottom: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.overlay,
  },
  counterText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.white,
  },
  sections: { gap: theme.spacing.sm },
  section: {
    gap: theme.spacing.sm,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
  },
  title: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.xl,
    lineHeight: 28,
    color: theme.colors.text,
  },
  posted: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  soldBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.dangerSoft,
  },
  soldText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.danger,
  },
  sectionTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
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
  seller: { flexDirection: "row", alignItems: "center", gap: theme.spacing.md },
  sellerInfo: { flex: 1, gap: 2 },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  sellerName: {
    flexShrink: 1,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  sellerMeta: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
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
  },
  ownerNote: {
    textAlign: "center",
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    paddingVertical: theme.spacing.md,
  },
});
