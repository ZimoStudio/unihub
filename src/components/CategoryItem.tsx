import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];

type Props = {
  label: string;
  icon?: string | null;
  active: boolean;
  onPress: () => void;
};

const FALLBACK: IconName = "pricetag-outline";

// Hanya guna nilai yang benar-benar nama ikon Ionicons; selain itu guna ikon sandaran
function resolveIcon(icon?: string | null): IconName {
  return icon && icon in Ionicons.glyphMap ? (icon as IconName) : FALLBACK;
}

export function CategoryItem({ label, icon, active, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={styles.item}
    >
      <View style={[styles.circle, active && styles.circleActive]}>
        <Ionicons
          name={resolveIcon(icon)}
          size={24}
          color={active ? theme.colors.white : theme.colors.text}
        />
      </View>
      <Text
        style={[styles.label, active && styles.labelActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: { width: 68, alignItems: "center", gap: theme.spacing.xs },
  circle: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
  },
  circleActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  label: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  labelActive: { fontFamily: theme.fonts.bodyBold, color: theme.colors.text },
});
