import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];

type Props = {
  label: string;
  icon?: string | null;
  active: boolean;
  onPress: () => void;
};

const KEYWORDS: [RegExp, IconName][] = [
  [/book|text|study|note/i, "book-outline"],
  [/electronic|gadget|phone|laptop|tech/i, "phone-portrait-outline"],
  [/fashion|cloth|wear|shoe/i, "shirt-outline"],
  [/furniture|home|hostel|room|kitchen/i, "bed-outline"],
  [/sport|fitness|gym/i, "basketball-outline"],
  [/stationer|office|art/i, "pencil-outline"],
  [/food|snack|drink/i, "fast-food-outline"],
  [/vehicle|bike|motor|car/i, "bicycle-outline"],
  [/ticket|event/i, "ticket-outline"],
  [/service/i, "construct-outline"],
];

function resolveIcon(label: string, icon?: string | null): IconName {
  if (icon && icon in Ionicons.glyphMap) return icon as IconName;
  return KEYWORDS.find(([re]) => re.test(label))?.[1] ?? "pricetag-outline";
}

export function CategoryItem({ label, icon, active, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.tile, active && styles.tileActive]}
    >
      <Ionicons
        name={resolveIcon(label, icon)}
        size={24}
        color={active ? theme.colors.primary : theme.colors.text}
      />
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
  tile: {
    width: 76,
    height: 76,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: theme.spacing.xs,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  tileActive: {
    borderColor: theme.colors.primarySoft,
    backgroundColor: theme.colors.primarySoft,
  },
  label: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.xs,
    color: theme.colors.textMuted,
  },
  labelActive: {
    fontFamily: theme.fonts.bodyBold,
    color: theme.colors.primary,
  },
});
