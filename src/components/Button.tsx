import { theme } from "@/constants/appTheme";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "outline";
};

export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = "primary",
}: Props) {
  const isDisabled = disabled || loading;
  const isPrimary = variant === "primary";
  const fg = isPrimary ? theme.colors.surface : theme.colors.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        isPrimary ? styles.primary : styles.outline,
        pressed && !isDisabled && { opacity: 0.8 },
        isDisabled && { opacity: 0.4 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.text, { color: fg }]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 52,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg,
  },
  primary: { backgroundColor: theme.colors.text },
  outline: { borderWidth: 1.5, borderColor: theme.colors.text },
  text: { fontFamily: theme.fonts.bodyBold, fontSize: theme.font.md },
});
