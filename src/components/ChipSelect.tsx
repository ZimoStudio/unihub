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
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              onPress={() => onChange(o.value)}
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
  label: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: theme.colors.textMuted,
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm },
  chip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 9,
    borderRadius: theme.radius.sm,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  chipActive: {
    borderColor: theme.colors.text,
    backgroundColor: theme.colors.text,
  },
  chipText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  chipTextActive: { color: theme.colors.surface },
  error: {
    fontFamily: theme.fonts.body,
    color: theme.colors.danger,
    fontSize: theme.font.sm,
  },
});
