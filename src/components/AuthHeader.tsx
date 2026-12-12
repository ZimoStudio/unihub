import { Logo } from "@/components/Logo";
import { theme } from "@/constants/appTheme";
import { StyleSheet, Text, View } from "react-native";

type Props = { title: string; subtitle?: string };

export function AuthHeader({ title, subtitle }: Props) {
  return (
    <View style={styles.wrap}>
      <Logo size={40} />
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.spacing.xl, marginBottom: theme.spacing.md },
  text: { gap: theme.spacing.xs },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    lineHeight: 34,
    color: theme.colors.text,
  },
  subtitle: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.textMuted,
  },
});
