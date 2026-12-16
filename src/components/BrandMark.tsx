import { theme } from "@/constants/appTheme";
import { StyleSheet, Text, View } from "react-native";

export function BrandMark({ size = 48 }: { size?: number }) {
  return (
    <View
      accessibilityLabel="UniHub"
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: size * 0.28 },
      ]}
    >
      <Text
        style={[
          styles.letter,
          { fontSize: size * 0.6, lineHeight: size * 0.75 },
        ]}
      >
        u
      </Text>
      <View
        style={[
          styles.dot,
          {
            width: size * 0.13,
            height: size * 0.13,
            right: size * 0.17,
            bottom: size * 0.22,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primary,
  },
  letter: {
    fontFamily: theme.fonts.display,
    color: theme.colors.white,
    includeFontPadding: false,
  },
  dot: { position: "absolute", backgroundColor: theme.colors.accent },
});
