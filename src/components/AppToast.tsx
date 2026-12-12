import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ToastConfig } from "react-native-toast-message";

type IconName = ComponentProps<typeof Ionicons>["name"];

const make = (icon: IconName, color: string) =>
  function AppToast({ text1 }: { text1?: string }) {
    return (
      <View style={styles.box} accessibilityRole="alert">
        <Ionicons name={icon} size={22} color={color} />
        <Text style={styles.text}>{text1}</Text>
      </View>
    );
  };

export const toastConfig: ToastConfig = {
  success: make("checkmark-circle", theme.colors.success),
  error: make("alert-circle", theme.colors.danger),
  info: make("information-circle", theme.colors.primary),
};

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    marginHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    ...theme.shadow.raised,
  },
  text: {
    flex: 1,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
});
