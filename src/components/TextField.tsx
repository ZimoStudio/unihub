import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";

type Props = TextInputProps & {
  label: string;
  error?: string;
  prefix?: string;
};

export function TextField({
  label,
  error,
  prefix,
  secureTextEntry,
  style,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secureTextEntry);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.row,
          focused && { borderColor: theme.colors.primary },
          !!error && { borderColor: theme.colors.danger },
        ]}
      >
        {!!prefix && <Text style={styles.prefix}>{prefix}</Text>}
        <TextInput
          {...rest}
          secureTextEntry={hidden}
          placeholderTextColor={theme.colors.disabled}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, style]}
        />
        {secureTextEntry && (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
          >
            <Ionicons
              name={hidden ? "eye-outline" : "eye-off-outline"}
              size={20}
              color={theme.colors.textMuted}
            />
          </Pressable>
        )}
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.spacing.xs },
  label: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
  },
  input: {
    flex: 1,
    minHeight: 48,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  error: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.danger,
  },
  prefix: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.textMuted,
  },
});
