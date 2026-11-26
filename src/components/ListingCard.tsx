import { theme } from "@/constants/appTheme";
import { Listing } from "@/types/listing";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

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
  const meta = [CONDITION[item.condition], item.location]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
    >
      <View>
        {cover ? (
          <Image source={{ uri: cover }} style={styles.image} />
        ) : (
          <View
            style={[
              styles.image,
              { backgroundColor: theme.colors.primarySoft },
            ]}
          />
        )}
        <View style={styles.price}>
          <Text style={styles.priceText}>
            RM {Number(item.price).toFixed(0)}
          </Text>
        </View>
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {item.title}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {meta}
      </Text>

      <View style={styles.sellerRow}>
        <Text style={styles.seller} numberOfLines={1}>
          {item.seller?.full_name ?? "User"}
        </Text>
        {item.seller?.is_student_verified && (
          <View style={styles.student}>
            <Text style={styles.studentText}>STUDENT</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, gap: 4 },
  image: { width: "100%", aspectRatio: 4 / 5, borderRadius: theme.radius.md },
  price: {
    position: "absolute",
    left: 0,
    bottom: 10,
    backgroundColor: theme.colors.text,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderTopRightRadius: theme.radius.sm,
    borderBottomRightRadius: theme.radius.sm,
  },
  priceText: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.md,
    color: theme.colors.surface,
  },
  title: {
    marginTop: 6,
    fontFamily: theme.fonts.bodyBold,
    fontSize: 14,
    lineHeight: 18,
    color: theme.colors.text,
  },
  meta: {
    fontFamily: theme.fonts.body,
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  sellerRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  seller: {
    fontFamily: theme.fonts.body,
    fontSize: 12,
    color: theme.colors.textMuted,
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
});
