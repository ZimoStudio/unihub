import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { StyleSheet, Text, View } from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];

const ITEMS: { icon: IconName; title: string; subtitle: string }[] = [
  { icon: "pricetag-outline", title: "Free to list", subtitle: "No fees" },
  {
    icon: "chatbubbles-outline",
    title: "Private chat",
    subtitle: "In-app only",
  },
  {
    icon: "shield-checkmark-outline",
    title: "Stay safe",
    subtitle: "Report & block",
  },
];

export function FeatureStrip() {
  return (
    <View style={styles.card}>
      {ITEMS.map((it, i) => (
        <View key={it.title} style={[styles.item, i > 0 && styles.divider]}>
          <Ionicons name={it.icon} size={22} color={theme.colors.primary} />
          <Text style={styles.title} numberOfLines={1}>
            {it.title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {it.subtitle}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  item: {
    flex: 1,
    alignItems: "center",
    gap: 2,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.sm,
  },
  divider: {
    borderLeftWidth: theme.border.width,
    borderLeftColor: theme.colors.border,
  },
  title: {
    marginTop: theme.spacing.xs,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.text,
  },
  subtitle: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
});
