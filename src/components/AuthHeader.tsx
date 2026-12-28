import { BrandMark } from "@/components/BrandMark";
import { theme } from "@/constants/appTheme";
import { StyleSheet, Text, View } from "react-native";

type Props = {
  title: string;
  subtitle?: string;
};

export function AuthHeader({ title, subtitle }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.logo}>
        <BrandMark size={44} />
        <Text style={styles.logoText}>UniHub</Text>
      </View>

      <View style={styles.welcome}>
        <Text style={styles.title}>
          {title}
          <Text style={styles.titleAccent}>.</Text>
        </Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: 32,
  },
  logo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  logoIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    fontFamily: theme.fonts.display,
    fontSize: 23,
    color: theme.colors.text,
    letterSpacing: -0.7,
  },
  welcome: {
    gap: 9,
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: 36,
    lineHeight: 43,
    letterSpacing: -1.2,
    color: theme.colors.text,
  },
  titleAccent: {
    color: theme.colors.primary,
  },
  subtitle: {
    fontFamily: theme.fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: theme.colors.textMuted,
  },
});
