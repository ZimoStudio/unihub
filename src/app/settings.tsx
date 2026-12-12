import { IconButton } from "@/components/IconButton";
import { MenuRow } from "@/components/MenuRow";
import { theme } from "@/constants/appTheme";
import { signOut } from "@/lib/auth";
import { useRouter } from "expo-router";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Settings() {
  const router = useRouter();

  const confirmLogout = () => {
    Alert.alert("Log out?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: () => signOut() },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <IconButton
            icon="arrow-back"
            label="Go back"
            onPress={() => router.replace("/profile")}
          />
          <Text style={styles.title}>Settings</Text>
        </View>

        <Text style={styles.group}>Privacy and safety</Text>
        <View style={styles.card}>
          <MenuRow
            icon="ban-outline"
            label="Blocked users"
            onPress={() => router.push("/blocked-users")}
          />
        </View>

        <Text style={styles.group}>Account</Text>
        <View style={styles.card}>
          <MenuRow
            icon="log-out-outline"
            label="Log out"
            destructive
            onPress={confirmLogout}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  content: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  header: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  group: {
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  card: {
    overflow: "hidden",
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
});
