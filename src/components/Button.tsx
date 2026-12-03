import { theme } from "@/constants/appTheme";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "destructive";

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: Variant;
  size?: "md" | "sm";
};

const COLORS: Record<Variant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: theme.colors.primary, fg: theme.colors.white },
  secondary: { bg: theme.colors.primarySoft, fg: theme.colors.primaryDark },
  outline: {
    bg: theme.colors.surface,
    fg: theme.colors.text,
    border: theme.colors.border,
  },
  ghost: { bg: "transparent", fg: theme.colors.primary },
  destructive: { bg: theme.colors.danger, fg: theme.colors.white },
};

export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = "primary",
  size = "md",
}: Props) {
  const isDisabled = !!disabled || !!loading;
  const c = COLORS[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      hitSlop={size === "sm" ? 4 : 0}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        size === "sm" ? styles.sm : styles.md,
        { backgroundColor: c.bg },
        c.border && { borderWidth: theme.border.width, borderColor: c.border },
        pressed && !isDisabled && { opacity: 0.85 },
        isDisabled && { opacity: 0.45 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c.fg} />
      ) : (
        <Text
          style={[styles.text, size === "sm" && styles.textSm, { color: c.fg }]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.xl,
  },
  md: { height: 48 },
  sm: { height: 40, paddingHorizontal: theme.spacing.lg },
  text: { fontFamily: theme.fonts.bodyBold, fontSize: theme.font.md },
  textSm: { fontSize: theme.font.sm },
});
