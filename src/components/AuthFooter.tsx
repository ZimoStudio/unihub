import { theme } from "@/constants/appTheme";
import { Href, Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

type Props = { prompt: string; label: string; href: Href };

export function AuthFooter({ prompt, label, href }: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.prompt}>{prompt}</Text>
      <Link href={href} style={styles.link}>
        {label}
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 4,
  },
  prompt: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.textMuted,
  },
  link: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.primary,
  },
});
