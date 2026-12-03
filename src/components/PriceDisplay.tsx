import { theme } from "@/constants/appTheme";
import { StyleSheet, Text } from "react-native";

type Props = {
  value: number | string;
  size?: "sm" | "md" | "lg";
  decimals?: number;
};

const SIZE = {
  sm: theme.font.sm,
  md: theme.font.md,
  lg: theme.font.xxl,
} as const;

export function PriceDisplay({ value, size = "md", decimals = 0 }: Props) {
  const fontSize = SIZE[size];
  return (
    <Text style={[styles.price, { fontSize }]}>
      <Text style={{ fontSize: fontSize * 0.65 }}>RM </Text>
      {Number(value).toFixed(decimals)}
    </Text>
  );
}

const styles = StyleSheet.create({
  price: { fontFamily: theme.fonts.heading, color: theme.colors.primary },
});
