import { theme } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

type StudentBadgeProps = {
  variant?: "default" | "compact";
};

export function StudentBadge({ variant = "default" }: StudentBadgeProps) {
  if (variant === "compact") {
    return (
      <View style={styles.compactBadge}>
        <Ionicons name="school" size={13} color="#805B08" />
      </View>
    );
  }

  return (
    <View style={styles.badge}>
      <Ionicons name="school" size={11} color={theme.colors.text} />
      <Text style={styles.text}>Student</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.accent,
  },

  text: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.xs,
    color: theme.colors.text,
  },

  compactBadge: {
    width: 25,
    height: 25,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF2CC",
  },
});
