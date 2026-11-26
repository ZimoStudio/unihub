import { theme } from "@/constants/appTheme";
import { StyleSheet, Text, View } from "react-native";

export function Logo({ size = 40 }: { size?: number; tagline?: string }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.word, { fontSize: size }]}>unihub</Text>
      <View style={[styles.dot, { width: size * 0.2, height: size * 0.2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-end", gap: 3 },
  word: {
    fontFamily: theme.fonts.display,
    color: theme.colors.text,
    letterSpacing: -1.5,
    includeFontPadding: false,
  },
  dot: { backgroundColor: theme.colors.primary, marginBottom: 6 },
});
