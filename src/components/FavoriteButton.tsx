import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { useSaved } from "@/context/SavedContext";
import { Ionicons } from "@expo/vector-icons";
import { memo } from "react";
import { Pressable, StyleSheet } from "react-native";

type Props = { listingId: string; sellerId: string; size?: number };

function FavoriteButtonComponent({ listingId, sellerId, size = 36 }: Props) {
  const { session, isReadOnly } = useAuth();
  const { favoriteIds, toggleFavorite } = useSaved();
  if (!session || isReadOnly || session.user.id === sellerId) return null;

  const saved = favoriteIds.has(listingId);
  return (
    <Pressable
      onPress={() => toggleFavorite(listingId)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={saved ? "Remove from wishlist" : "Save to wishlist"}
      accessibilityState={{ selected: saved }}
      style={[
        styles.btn,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <Ionicons
        name={saved ? "heart" : "heart-outline"}
        size={size * 0.56}
        color={saved ? theme.colors.danger : theme.colors.text}
      />
    </Pressable>
  );
}

export const FavoriteButton = memo(FavoriteButtonComponent);

const styles = StyleSheet.create({
  btn: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
    ...theme.shadow.card,
  },
});
