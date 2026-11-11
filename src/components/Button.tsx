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

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        isPrimary ? styles.primary : styles.outline,
        pressed && !isDisabled && { opacity: 0.85 },
        isDisabled &&
          (isPrimary ? styles.primaryDisabled : styles.outlineDisabled),
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={isPrimary ? theme.colors.white : theme.colors.primary}
        />
      ) : (
        <Text
          style={[
            styles.text,
            { color: isPrimary ? theme.colors.white : theme.colors.primary },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 50,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg,
  },
  primary: { backgroundColor: theme.colors.primary },
  primaryDisabled: { backgroundColor: theme.colors.disabled },
  outline: {
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    backgroundColor: "transparent",
  },
  outlineDisabled: { borderColor: theme.colors.disabled },
  text: { fontSize: theme.font.md, fontWeight: "600" },
});
