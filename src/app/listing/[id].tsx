import { Button } from "@/components/Button";
import { SafetyMenu } from "@/components/SafetyMenu";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getOrCreateConversation } from "@/lib/chat";
import { getAuthErrorMessage } from "@/lib/errors";
import { fetchListing } from "@/lib/listings";
import { toast } from "@/lib/toast";
import { ListingDetail } from "@/types/listing";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const CONDITION_LABEL = {
  new: "New",
  like_new: "Like New",
  used: "Used",
} as const;

function timeAgo(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} minutes ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hours ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const { width } = useWindowDimensions();
  const [item, setItem] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<string>>(null);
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
      <View style={styles.center}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  const isOwner = session?.user.id === item.seller_id;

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
              ref={listRef}
              data={item.images}
              keyExtractor={(u) => u}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={onScrollEnd}
              renderItem={({ item: uri }) => (
                <Image
                  source={{ uri }}
                  style={{ width, height: width }}
                  resizeMode="cover"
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
            <View style={styles.dots}>
              {item.images.map((u, i) => (
                <View
                  key={u}
                  style={[styles.dot, i === index && styles.dotActive]}
                />
              ))}
            </View>
          )}

          <SafeAreaView
            edges={["top"]}
            style={styles.backWrap}
            pointerEvents="box-none"
          >
            <Pressable
              onPress={() => router.back()}
              style={styles.backBtn}
              hitSlop={8}
            >
              <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
            </Pressable>

            {!isOwner && (
              <View style={styles.backBtn}>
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

        {/* Maklumat */}
        <View style={styles.body}>
          <Text style={styles.price}>RM {Number(item.price).toFixed(2)}</Text>
          <Text style={styles.title}>{item.title}</Text>

          <View style={styles.tags}>
            <View style={styles.tag}>
              <Text style={styles.tagText}>
                {CONDITION_LABEL[item.condition]}
              </Text>
            </View>
            {!!item.category && (
              <View style={styles.tag}>
                <Text style={styles.tagText}>{item.category.name}</Text>
              </View>
            )}
            {item.status === "sold" && (
              <View
                style={[
                  styles.tag,
                  { backgroundColor: theme.colors.dangerSoft },
                ]}
              >
                <Text style={[styles.tagText, { color: theme.colors.danger }]}>
                  Terjual
                </Text>
              </View>
            )}
          </View>

          <View style={styles.metaRow}>
            {!!item.location && (
              <View style={styles.metaItem}>
                <Ionicons
                  name="location-outline"
                  size={16}
                  color={theme.colors.textMuted}
                />
                <Text style={styles.meta}>{item.location}</Text>
              </View>
            )}
            <View style={styles.metaItem}>
              <Ionicons
                name="time-outline"
                size={16}
                color={theme.colors.textMuted}
              />
              <Text style={styles.meta}>{timeAgo(item.created_at)}</Text>
            </View>
          </View>

          {!!item.description && (
            <View style={styles.block}>
              <Text style={styles.blockTitle}>Description</Text>
              <Text style={styles.desc}>{item.description}</Text>
            </View>
          )}

          <View style={styles.block}>
            <Text style={styles.blockTitle}>Seller</Text>
            <View style={styles.seller}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(item.seller?.full_name ?? "?").charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.sellerName} numberOfLines={1}>
                    {item.seller?.full_name ?? "User"}
                  </Text>
                  {item.seller?.is_student_verified && (
                    <View style={styles.student}>
                      <Text style={styles.studentText}>STUDENT</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.meta}>
                  {item.seller?.is_student_verified
                    ? (item.seller.university ?? "Student verified")
                    : "Not verified as student"}
                </Text>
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
            title="Contact seller"
            loading={contacting}
            disabled={item.status !== "active"}
            onPress={onContact}
          />
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  noImage: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primarySoft,
  },
  dots: {
    position: "absolute",
    bottom: 30,
    alignSelf: "center",
    flexDirection: "row",
    gap: 4,
  },
  dot: { width: 16, height: 3, backgroundColor: "rgba(255,255,255,0.5)" },
  dotActive: { width: 28, backgroundColor: theme.colors.white },
  backWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing.lg,
  },
  backBtn: {
    marginTop: theme.spacing.sm,
    width: 42,
    height: 42,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    marginTop: -16,
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
    backgroundColor: theme.colors.background,
    padding: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  price: {
    fontFamily: theme.fonts.display,
    fontSize: 40,
    letterSpacing: -1.5,
    color: theme.colors.primary,
  },
  title: {
    fontFamily: theme.fonts.heading,
    fontSize: 22,
    lineHeight: 27,
    color: theme.colors.text,
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm },
  tag: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 5,
    borderRadius: theme.radius.sm,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
  tagText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 12,
    color: theme.colors.text,
  },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.lg },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  meta: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  block: {
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  blockTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: theme.colors.text,
  },
  desc: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.text,
    lineHeight: 24,
  },
  seller: { flexDirection: "row", alignItems: "center", gap: theme.spacing.md },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: theme.fonts.heading,
    color: theme.colors.surface,
    fontSize: theme.font.lg,
  },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sellerName: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
    flexShrink: 1,
  },
  student: {
    backgroundColor: theme.colors.accent,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 2,
  },
  studentText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 0.8,
    color: theme.colors.text,
  },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: theme.spacing.xl,
    paddingTop: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  ownerNote: {
    textAlign: "center",
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
    paddingVertical: theme.spacing.md,
  },
});
