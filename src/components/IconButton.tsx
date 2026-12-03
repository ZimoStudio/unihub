import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { Pressable, StyleSheet } from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];

type Props = {
  icon: IconName;
  label: string;
  onPress: () => void;
  variant?: "plain" | "filled";
  size?: number;
};

export function IconButton({
  icon,
  label,
  onPress,
  variant = "plain",
  size = 44,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size, borderRadius: size / 2 },
        variant === "filled" && styles.filled,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Ionicons name={icon} size={22} color={theme.colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center" },
  filled: { backgroundColor: theme.colors.surface, ...theme.shadow.card },
});
