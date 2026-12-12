import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];

type Props = {
  icon: IconName;
  label: string;
  onPress: () => void;
  destructive?: boolean;
  divider?: boolean;
};

export function MenuRow({ icon, label, onPress, destructive, divider }: Props) {
  const color = destructive ? theme.colors.danger : theme.colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        divider && styles.divider,
        pressed && { backgroundColor: theme.colors.placeholder },
      ]}
    >
      <Ionicons name={icon} size={22} color={color} />
      <Text style={[styles.label, { color }]}>{label}</Text>
      {!destructive && (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={theme.colors.disabled}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    minHeight: 52,
    paddingHorizontal: theme.spacing.lg,
  },
  divider: {
    borderTopWidth: theme.border.width,
    borderTopColor: theme.colors.border,
  },
  label: { flex: 1, fontFamily: theme.fonts.body, fontSize: theme.font.md },
});
