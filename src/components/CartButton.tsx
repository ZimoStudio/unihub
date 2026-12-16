import { theme } from "@/constants/appTheme";
import { useSaved } from "@/context/SavedContext";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

export function CartButton() {
  const router = useRouter();
  const { cartIds } = useSaved();
  const count = cartIds.size;

  return (
    <Pressable
      onPress={() => router.push("/cart")}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`Cart, ${count} ${count === 1 ? "item" : "items"}`}
      style={styles.btn}
    >
      <Ionicons name="cart-outline" size={24} color={theme.colors.text} />
      {count > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 9 ? "9+" : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primary,
  },
  badgeText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 11,
    color: theme.colors.white,
  },
});
