import { theme } from "@/constants/appTheme";
import { resolveCategoryIcon } from "@/lib/category-icon";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];

type Props = {
  label: string;
  icon?: string | null;
  active: boolean;
  onPress: () => void;
};

const palette = [
  { background: "#F1F4F8", icon: "#52647A" },
  { background: "#F1F4F8", icon: "#52647A" },
  { background: "#F1F4F8", icon: "#52647A" },
  { background: "#F1F4F8", icon: "#52647A" },
  { background: "#F1F4F8", icon: "#52647A" },
  { background: "#F1F4F8", icon: "#52647A" },
];

function getCategoryColor(label: string) {
  const value = label.toLowerCase();

  if (/book|stationery|education/.test(value)) return palette[0];
  if (/electronic|gadget|tech/.test(value)) return palette[1];
  if (/sport|outdoor|fitness/.test(value)) return palette[2];
  if (/fashion|clothing|wear|beauty/.test(value)) return palette[3];
  if (/food|drink|kitchen/.test(value)) return palette[4];
  if (/home|living|accessor/.test(value)) return palette[5];

  const hash = [...value].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return palette[hash % palette.length];
}

export function CategoryItem({ label, icon, active, onPress }: Props) {
  const colors = getCategoryColor(label);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.tile,
        active && styles.tileActive,
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          {
            backgroundColor: active
              ? theme.colors.primarySoft
              : colors.background,
          },
        ]}
      >
        <Ionicons
          name={resolveCategoryIcon(label, icon) as IconName}
          size={25}
          color={active ? theme.colors.primary : colors.icon}
        />
      </View>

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
    width: 70,
    height: 78,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 4,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#F0F1F4",
    backgroundColor: "#FFFFFF",
  },
  tileActive: {
    borderColor: "#A9CCF5",
    backgroundColor: "#F3F7FC",
  },
  pressed: {
    opacity: 0.8,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F4F8",
  },
  label: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: 10,
    color: "#667085",
  },
  labelActive: {
    color: theme.colors.primary,
  },
});
