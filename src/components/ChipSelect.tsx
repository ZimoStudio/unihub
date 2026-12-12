import { theme } from "@/constants/appTheme";
import { Pressable, StyleSheet, Text, View } from "react-native";

type Option<T> = { value: T; label: string };

type Props<T> = {
  label: string;
  options: Option<T>[];
  value: T | undefined;
  onChange: (v: T) => void;
  error?: string;
};

export function ChipSelect<T extends string | number>({
  label,
  options,
  value,
  onChange,
  error,
}: Props<T>) {
  return (
    <View style={styles.wrap}>
      {!!label && <Text style={styles.label}>{label}</Text>}

      <View style={styles.row}>
        {options.map((o) => {
          const active = o.value === value;

          return (
            <Pressable
              key={String(o.value)}
              onPress={() => onChange(o.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.spacing.sm },
  label: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  chip: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.full,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  chipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  chipText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
  chipTextActive: { color: theme.colors.white },
  error: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.danger,
  },
});
