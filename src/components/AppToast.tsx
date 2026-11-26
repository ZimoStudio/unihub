import { theme } from "@/constants/appTheme";
import { StyleSheet, Text, View } from "react-native";
import { ToastConfig } from "react-native-toast-message";

const make = (stripe: string) =>
  function AppToast({ text1 }: { text1?: string }) {
    return (
      <View style={styles.box}>
        <View style={[styles.stripe, { backgroundColor: stripe }]} />
        <Text style={styles.text}>{text1}</Text>
      </View>
    );
  };

export const toastConfig: ToastConfig = {
  success: make(theme.colors.success),
  error: make(theme.colors.primary),
  info: make(theme.colors.accent),
};

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "stretch",
    marginHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.text,
    borderRadius: theme.radius.sm,
    overflow: "hidden",
  },
  stripe: { width: 6 },
  text: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: theme.spacing.md,
    fontFamily: theme.fonts.bodyBold,
    fontSize: 14,
    color: theme.colors.surface,
  },
});
