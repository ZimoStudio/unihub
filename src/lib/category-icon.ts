import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";

type IconName = ComponentProps<typeof Ionicons>["name"];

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

export function resolveCategoryIcon(
  label: string,
  icon?: string | null,
): IconName {
  if (icon && icon in Ionicons.glyphMap) return icon as IconName;
  return KEYWORDS.find(([re]) => re.test(label))?.[1] ?? "pricetag-outline";
}
